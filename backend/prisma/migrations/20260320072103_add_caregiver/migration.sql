-- CreateEnum
CREATE TYPE "CaregiverStatus" AS ENUM ('PENDING', 'ACTIVE', 'REVOKED');

-- CreateTable
CREATE TABLE "CaregiverLink" (
    "id" TEXT NOT NULL,
    "caregiverId" TEXT NOT NULL,
    "dependentId" TEXT NOT NULL,
    "status" "CaregiverStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CaregiverLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CaregiverInvite" (
    "id" TEXT NOT NULL,
    "caregiverId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "accepted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CaregiverInvite_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CaregiverLink_dependentId_status_idx" ON "CaregiverLink"("dependentId", "status");

-- CreateIndex
CREATE INDEX "CaregiverLink_caregiverId_status_idx" ON "CaregiverLink"("caregiverId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "CaregiverLink_caregiverId_dependentId_key" ON "CaregiverLink"("caregiverId", "dependentId");

-- CreateIndex
CREATE UNIQUE INDEX "CaregiverInvite_token_key" ON "CaregiverInvite"("token");

-- CreateIndex
CREATE INDEX "CaregiverInvite_caregiverId_email_idx" ON "CaregiverInvite"("caregiverId", "email");

-- AddForeignKey
ALTER TABLE "CaregiverLink" ADD CONSTRAINT "CaregiverLink_caregiverId_fkey" FOREIGN KEY ("caregiverId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaregiverLink" ADD CONSTRAINT "CaregiverLink_dependentId_fkey" FOREIGN KEY ("dependentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaregiverInvite" ADD CONSTRAINT "CaregiverInvite_caregiverId_fkey" FOREIGN KEY ("caregiverId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
