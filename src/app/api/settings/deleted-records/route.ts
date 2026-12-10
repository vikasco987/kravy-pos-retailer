import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getEffectiveClerkId } from "@/lib/auth-utils";
import {
  DeleteRecordType,
  getRequiredPermissionForRecord,
  hasDeletePermission,
} from "@/lib/tenant-delete-rbac";

export async function GET(req: NextRequest) {
  try {
    const businessOwnerId = await getEffectiveClerkId();
    if (!businessOwnerId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const filter = searchParams.get("filter") || "ALL";

    const where: any = { businessOwnerId };
    if (filter === "PENDING_APPROVAL") {
      where.approvalStatus = "PENDING";
    }

    const logs = await prisma.tenantDeleteAudit.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 200,
    });

    return NextResponse.json({ records: logs });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to load deleted records" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const businessOwnerId = await getEffectiveClerkId();
    if (!businessOwnerId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const operation = String(body.operation || "EXECUTE_DELETE"); // EXECUTE_DELETE | APPROVE_REQUEST | REJECT_REQUEST | RESTORE
    const userRole = String(body.userRole || "OWNER").toUpperCase();
    const userId = String(body.userId || businessOwnerId);
    const userName = String(body.userName || "Business User");

    const policy = await prisma.tenantDeletePolicy.findUnique({
      where: {
        businessOwnerId_roleName: {
          businessOwnerId,
          roleName: userRole,
        },
      },
    });

    if (operation === "RESTORE") {
      if (!hasDeletePermission(userRole, policy?.permissions, "RESTORE_RECORDS")) {
        return NextResponse.json({ error: "Permission denied: You cannot restore deleted records." }, { status: 403 });
      }
      const auditId = String(body.auditId || "");
      const existing = await prisma.tenantDeleteAudit.findFirst({
        where: { id: auditId, businessOwnerId },
      });
      if (!existing) {
        return NextResponse.json({ error: "Record not found for this business." }, { status: 404 });
      }
      if (existing.recordType === "FINAL_BILL") {
        return NextResponse.json(
          { error: "Cancelled Final Bills cannot be reactivated through ordinary Restore." },
          { status: 400 }
        );
      }

      if (existing.recordType === "CUSTOMER") {
        await prisma.party.updateMany({
          where: { id: existing.recordId, createdBy: businessOwnerId },
          data: { status: "ACTIVE" },
        });
      } else if (existing.recordType === "ITEM") {
        await prisma.jewelleryItemMaster.updateMany({
          where: { id: existing.recordId, clerkUserId: businessOwnerId },
          data: { isActive: true },
        });
      }

      const restoredLog = await prisma.tenantDeleteAudit.create({
        data: {
          businessOwnerId,
          userId,
          userName,
          userRole,
          recordId: existing.recordId,
          recordType: existing.recordType,
          recordName: existing.recordName,
          action: "RESTORE",
          reason: String(body.reason || "Restored from Recovery Center"),
          previousStatus: existing.newStatus || "DELETED",
          newStatus: "ACTIVE",
          approvalStatus: "NONE",
        },
      });

      return NextResponse.json({ success: true, audit: restoredLog });
    }

    if (operation === "APPROVE_REQUEST" || operation === "REJECT_REQUEST") {
      if (userRole !== "OWNER" && userRole !== "ADMIN" && userRole !== "MANAGER") {
        return NextResponse.json({ error: "Only Owner, Admin, or Manager can approve/reject requests." }, { status: 403 });
      }
      const auditId = String(body.auditId || "");
      const pending = await prisma.tenantDeleteAudit.findFirst({
        where: { id: auditId, businessOwnerId, approvalStatus: "PENDING" },
      });
      if (!pending) {
        return NextResponse.json({ error: "Pending approval request not found." }, { status: 404 });
      }

      const nextApproval = operation === "APPROVE_REQUEST" ? "APPROVED" : "REJECTED";
      const updated = await prisma.tenantDeleteAudit.update({
        where: { id: pending.id },
        data: {
          approvalStatus: nextApproval,
          approvedBy: userName,
          approvedAt: new Date(),
          action: operation === "APPROVE_REQUEST" ? "CANCEL_VOID" : "APPROVAL_REJECTED",
          newStatus: operation === "APPROVE_REQUEST" ? "CANCELLED" : pending.previousStatus,
        },
      });

      return NextResponse.json({ success: true, audit: updated });
    }

    // EXECUTE_DELETE
    const recordId = String(body.recordId || "");
    const recordType = String(body.recordType || "") as DeleteRecordType;
    const recordName = String(body.recordName || "Record");
    const reason = String(body.reason || "").trim();

    if (!recordId || !recordType || !reason) {
      return NextResponse.json({ error: "recordId, recordType, and reason are required." }, { status: 400 });
    }

    const reqPerm = getRequiredPermissionForRecord(recordType);
    if (!hasDeletePermission(userRole, policy?.permissions, reqPerm)) {
      return NextResponse.json(
        { error: `Permission denied: Your role (${userRole}) does not have ${reqPerm}.` },
        { status: 403 }
      );
    }

    const needsApproval =
      recordType === "FINAL_BILL" &&
      Boolean(policy?.requireApprovalForFinalCancel) &&
      userRole !== "OWNER" &&
      userRole !== "ADMIN";

    if (needsApproval) {
      const pendingLog = await prisma.tenantDeleteAudit.create({
        data: {
          businessOwnerId,
          userId,
          userName,
          userRole,
          recordId,
          recordType,
          recordName,
          action: "APPROVAL_REQUESTED",
          reason,
          previousStatus: "ACTIVE",
          newStatus: "PENDING_CANCELLATION",
          approvalStatus: "PENDING",
          financialImpactJson: body.financialImpact ? JSON.stringify(body.financialImpact) : null,
        },
      });
      return NextResponse.json({ success: true, pendingApproval: true, audit: pendingLog });
    }

    let action = "SOFT_DELETE";
    let newStatus = "DELETED";

    if (recordType === "FINAL_BILL") {
      action = "CANCEL_VOID";
      newStatus = "CANCELLED";
    } else if (recordType === "CUSTOMER") {
      action = "ARCHIVE";
      newStatus = "ARCHIVED";
      await prisma.party.updateMany({
        where: { id: recordId, createdBy: businessOwnerId },
        data: { status: "ARCHIVED" },
      });
    } else if (recordType === "ITEM") {
      action = "ARCHIVE";
      newStatus = "ARCHIVED";
      await prisma.jewelleryItemMaster.updateMany({
        where: { id: recordId, clerkUserId: businessOwnerId },
        data: { isActive: false },
      });
    }

    const audit = await prisma.tenantDeleteAudit.create({
      data: {
        businessOwnerId,
        userId,
        userName,
        userRole,
        recordId,
        recordType,
        recordName,
        action,
        reason,
        previousStatus: "ACTIVE",
        newStatus,
        approvalStatus: "NONE",
        financialImpactJson: body.financialImpact ? JSON.stringify(body.financialImpact) : null,
      },
    });

    return NextResponse.json({ success: true, pendingApproval: false, audit });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to process delete/cancel request" }, { status: 500 });
  }
}
