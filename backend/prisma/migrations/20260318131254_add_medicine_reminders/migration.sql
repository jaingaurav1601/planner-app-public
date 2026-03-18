-- CreateEnum
CREATE TYPE "DoseStatus" AS ENUM ('PENDING', 'TAKEN', 'SKIPPED');

-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'MEDICINE_REMINDER';

-- AlterTable
ALTER TABLE "Notification" ADD COLUMN     "emailSent" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "Medicine" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "dosage" TEXT,
    "times" TEXT[],
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Medicine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DoseLog" (
    "id" TEXT NOT NULL,
    "medicineId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "scheduledAt" TIMESTAMP(3) NOT NULL,
    "status" "DoseStatus" NOT NULL DEFAULT 'PENDING',
    "loggedAt" TIMESTAMP(3),
    "emailSent" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "DoseLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Medicine_userId_active_idx" ON "Medicine"("userId", "active");

-- CreateIndex
CREATE INDEX "DoseLog_userId_scheduledAt_idx" ON "DoseLog"("userId", "scheduledAt");

-- CreateIndex
CREATE INDEX "DoseLog_emailSent_scheduledAt_idx" ON "DoseLog"("emailSent", "scheduledAt");

-- CreateIndex
CREATE UNIQUE INDEX "DoseLog_medicineId_scheduledAt_key" ON "DoseLog"("medicineId", "scheduledAt");

-- AddForeignKey
ALTER TABLE "Medicine" ADD CONSTRAINT "Medicine_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DoseLog" ADD CONSTRAINT "DoseLog_medicineId_fkey" FOREIGN KEY ("medicineId") REFERENCES "Medicine"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DoseLog" ADD CONSTRAINT "DoseLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
