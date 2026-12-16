-- CreateTable
CREATE TABLE "ChildSupply" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "childId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "plannedPrice" DOUBLE PRECISION,
    "plannedDays" INTEGER,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChildSupply_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChildSupplyPurchase" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "supplyId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "endDate" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChildSupplyPurchase_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ChildSupply_userId_childId_idx" ON "ChildSupply"("userId", "childId");

-- CreateIndex
CREATE INDEX "ChildSupplyPurchase_userId_idx" ON "ChildSupplyPurchase"("userId");

-- CreateIndex
CREATE INDEX "ChildSupplyPurchase_supplyId_date_idx" ON "ChildSupplyPurchase"("supplyId", "date");

-- AddForeignKey
ALTER TABLE "ChildSupply" ADD CONSTRAINT "ChildSupply_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChildSupply" ADD CONSTRAINT "ChildSupply_childId_fkey" FOREIGN KEY ("childId") REFERENCES "ChildPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChildSupplyPurchase" ADD CONSTRAINT "ChildSupplyPurchase_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChildSupplyPurchase" ADD CONSTRAINT "ChildSupplyPurchase_supplyId_fkey" FOREIGN KEY ("supplyId") REFERENCES "ChildSupply"("id") ON DELETE CASCADE ON UPDATE CASCADE;

