import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where, writeBatch } from "firebase/firestore";

const projectId = "ib-connect-ae936";
const rules = await readFile(new URL("../../../firestore.rules", import.meta.url), "utf8");
const testEnv = await initializeTestEnvironment({ projectId, firestore: { rules } });

const publicDb = testEnv.unauthenticatedContext().firestore();
const memberDb = testEnv.authenticatedContext("member-001", { role: "customer" }).firestore();
const otherDb = testEnv.authenticatedContext("member-002", { role: "professional" }).firestore();
const applicantDb = testEnv.authenticatedContext("new-pro-001", { email: "newpro@example.com" }).firestore();
const founderDb = testEnv.authenticatedContext("founder-001", { role: "founder_admin" }).firestore();

async function seed() {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    const records = [
      ["professionals/approved-001", { businessName: "Approved Business", verificationStatus: "approved", accountStatus: "active" }],
      ["professionals/pending-001", { businessName: "Pending Business", verificationStatus: "pending", accountStatus: "active" }],
      ["professionals/suspended-001", { businessName: "Suspended Business", verificationStatus: "approved", accountStatus: "suspended" }],
      ["categories/home-services", { name: "Home Services", active: true }],
      ["categories/hidden-category", { name: "Hidden", active: false }],
      ["reviews/approved-review", { status: "approved", rating: 5 }],
      ["reviews/pending-review", { status: "pending", rating: 4 }],
      ["users/member-001", { email: "member@example.com", role: "customer" }],
      ["users/member-002", { email: "other@example.com", role: "professional" }],
      ["serviceRequests/request-001", { status: "pending" }],
      ["notifications/notification-001", { recipientUid: "member-001" }],
      ["activityLogs/log-001", { action: "seeded" }],
      ["platformSettings/general", { maintenanceMode: false }]
    ];
    for (const [path, data] of records) await setDoc(doc(db, path), data);
  });
}

async function test(name, callback) {
  await callback();
  console.log(`PASS  ${name}`);
}

try {
  await seed();

  await test("Public reads approved active professional profiles", async () => {
    await assertSucceeds(getDoc(doc(publicDb, "professionals/approved-001")));
  });

  await test("Public cannot read pending or suspended professional profiles", async () => {
    await assertFails(getDoc(doc(publicDb, "professionals/pending-001")));
    await assertFails(getDoc(doc(publicDb, "professionals/suspended-001")));
  });

  await test("Directory queries must filter to approved and active profiles", async () => {
    const safeQuery = query(collection(publicDb, "professionals"),
      where("verificationStatus", "==", "approved"),
      where("accountStatus", "==", "active"));
    const result = await assertSucceeds(getDocs(safeQuery));
    assert.equal(result.size, 1);
    await assertFails(getDocs(collection(publicDb, "professionals")));
  });

  await test("Public reads active categories and approved reviews only", async () => {
    await assertSucceeds(getDoc(doc(publicDb, "categories/home-services")));
    await assertFails(getDoc(doc(publicDb, "categories/hidden-category")));
    await assertSucceeds(getDoc(doc(publicDb, "reviews/approved-review")));
    await assertFails(getDoc(doc(publicDb, "reviews/pending-review")));
  });

  await test("A new professional can submit a valid pending registration", async () => {
    const batch = writeBatch(applicantDb);
    batch.set(doc(applicantDb, "users/new-pro-001"), {
      uid: "new-pro-001",
      fullName: "New Professional",
      email: "newpro@example.com",
      phone: "+2348012345678",
      role: "professional",
      accountStatus: "pending",
      createdAt: serverTimestamp()
    });
    batch.set(doc(applicantDb, "professionalApplications/new-pro-001"), {
      uid: "new-pro-001",
      fullName: "New Professional",
      email: "newpro@example.com",
      phone: "+2348012345678",
      whatsapp: "",
      businessName: "New Local Services",
      category: "Plumbing",
      location: "Oluyole, Ibadan",
      description: "We provide reliable plumbing repairs and installation services for homes and businesses.",
      services: ["Pipe repairs", "Bathroom installation"],
      status: "pending",
      termsAccepted: true,
      submittedAt: serverTimestamp()
    });
    await assertSucceeds(batch.commit());
    await assertSucceeds(getDoc(doc(applicantDb, "professionalApplications/new-pro-001")));
    await assertFails(updateDoc(doc(applicantDb, "professionalApplications/new-pro-001"), {
      status: "approved"
    }));
  });

  await test("A new professional cannot self-approve or inject unsupported application fields", async () => {
    const batch = writeBatch(applicantDb);
    batch.set(doc(applicantDb, "users/new-pro-002"), {
      uid: "new-pro-002",
      fullName: "Another Professional",
      email: "newpro@example.com",
      phone: "+2348012345678",
      role: "professional",
      accountStatus: "approved",
      createdAt: serverTimestamp()
    });
    batch.set(doc(applicantDb, "professionalApplications/new-pro-002"), {
      uid: "new-pro-002",
      fullName: "Another Professional",
      email: "newpro@example.com",
      phone: "+2348012345678",
      whatsapp: "",
      businessName: "Injected Listing",
      category: "Plumbing",
      location: "Ibadan",
      description: "This is a sufficiently long description for the registration rules test.",
      services: ["Plumbing"],
      status: "approved",
      termsAccepted: true,
      submittedAt: serverTimestamp(),
      verificationStatus: "approved"
    });
    await assertFails(batch.commit());
  });

  await test("Users can read only their own user record", async () => {
    await assertSucceeds(getDoc(doc(memberDb, "users/member-001")));
    await assertFails(getDoc(doc(memberDb, "users/member-002")));
  });

  await test("Users cannot self-assign founder privileges", async () => {
    await assertFails(setDoc(doc(memberDb, "users/member-001"), {
      email: "member@example.com", role: "founder_admin"
    }));
  });

  await test("Non-founders cannot create professional profiles or categories", async () => {
    await assertFails(setDoc(doc(memberDb, "professionals/new-profile"), {
      verificationStatus: "approved", accountStatus: "active"
    }));
    await assertFails(setDoc(doc(otherDb, "categories/new-category"), {
      name: "Injected", active: true
    }));
  });

  await test("Non-founders cannot read or write service requests and notifications", async () => {
    await assertFails(getDoc(doc(memberDb, "serviceRequests/request-001")));
    await assertFails(getDoc(doc(memberDb, "notifications/notification-001")));
    await assertFails(setDoc(doc(memberDb, "serviceRequests/forged"), { status: "pending" }));
    await assertFails(setDoc(doc(memberDb, "notifications/forged"), { message: "Injected" }));
  });

  await test("Founder claim grants administrative access", async () => {
    await assertSucceeds(getDoc(doc(founderDb, "serviceRequests/request-001")));
    await assertSucceeds(getDoc(doc(founderDb, "notifications/notification-001")));
    await assertSucceeds(setDoc(doc(founderDb, "platformSettings/general"), { maintenanceMode: true }));
    await assertSucceeds(setDoc(doc(founderDb, "professionals/pending-001"), {
      businessName: "Pending Business", verificationStatus: "approved", accountStatus: "active"
    }));
  });

  await test("Founder can read audit logs but cannot write them directly", async () => {
    await assertSucceeds(getDoc(doc(founderDb, "activityLogs/log-001")));
    await assertFails(setDoc(doc(founderDb, "activityLogs/forged"), { action: "forged" }));
  });

  await test("Unknown collections remain denied, including to founder", async () => {
    await assertFails(getDoc(doc(publicDb, "privateInternalData/secret")));
    await assertFails(setDoc(doc(founderDb, "privateInternalData/secret"), { value: "no" }));
  });

  console.log("\nAll Firestore security rule tests passed.");
} finally {
  await testEnv.cleanup();
}
