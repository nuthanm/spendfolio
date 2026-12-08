-- CreateTable
CREATE TABLE "ChildPlan" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT 'Baby',
    "details" TEXT NOT NULL DEFAULT '{}',
    "plan" TEXT NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChildPlan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ChildPlan_userId_idx" ON "ChildPlan"("userId");

-- AddForeignKey
ALTER TABLE "ChildPlan" ADD CONSTRAINT "ChildPlan_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
