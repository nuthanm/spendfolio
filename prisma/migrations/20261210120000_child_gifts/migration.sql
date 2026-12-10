-- CreateTable
CREATE TABLE "ChildGift" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "childId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "event" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "giver" TEXT NOT NULL DEFAULT '',
    "relation" TEXT NOT NULL DEFAULT '',
    "amount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "item" TEXT NOT NULL DEFAULT '',
    "weightGrams" DOUBLE PRECISION,
    "note" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChildGift_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChildGiftInvestment" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "childId" TEXT NOT NULL,
    "event" TEXT NOT NULL DEFAULT '',
    "instrument" TEXT NOT NULL,
    "institution" TEXT NOT NULL DEFAULT '',
    "mode" TEXT NOT NULL DEFAULT 'fixed',
    "startDate" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "closed" BOOLEAN NOT NULL DEFAULT false,
    "note" TEXT NOT NULL DEFAULT '',
    "data" TEXT NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChildGiftInvestment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ChildGift_userId_childId_idx" ON "ChildGift"("userId", "childId");

-- CreateIndex
CREATE INDEX "ChildGiftInvestment_userId_childId_idx" ON "ChildGiftInvestment"("userId", "childId");

-- AddForeignKey
ALTER TABLE "ChildGift" ADD CONSTRAINT "ChildGift_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChildGift" ADD CONSTRAINT "ChildGift_childId_fkey" FOREIGN KEY ("childId") REFERENCES "ChildPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChildGiftInvestment" ADD CONSTRAINT "ChildGiftInvestment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChildGiftInvestment" ADD CONSTRAINT "ChildGiftInvestment_childId_fkey" FOREIGN KEY ("childId") REFERENCES "ChildPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;
