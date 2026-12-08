-- CreateTable
CREATE TABLE "ChildExpense" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "childId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "monthKey" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChildExpense_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ChildExpense_userId_childId_monthKey_idx" ON "ChildExpense"("userId", "childId", "monthKey");

-- AddForeignKey
ALTER TABLE "ChildExpense" ADD CONSTRAINT "ChildExpense_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChildExpense" ADD CONSTRAINT "ChildExpense_childId_fkey" FOREIGN KEY ("childId") REFERENCES "ChildPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;
