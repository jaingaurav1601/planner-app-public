-- DropIndex
DROP INDEX "DoseLog_emailSent_scheduledAt_idx";

-- CreateIndex
CREATE INDEX "DoseLog_userId_emailSent_scheduledAt_idx" ON "DoseLog"("userId", "emailSent", "scheduledAt");
