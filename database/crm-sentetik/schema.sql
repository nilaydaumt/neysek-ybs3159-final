-- NEYSEK? CRM | SQLite referans şeması. Yalnızca boş bir test veritabanında kullanın.
-- Uygulama kendi JavaScript modelini kullanır. İş kurallarının tamamı burada yinelenmez.
PRAGMA foreign_keys = ON;
BEGIN;

CREATE TABLE "Customers" (
  "CustomerID" TEXT PRIMARY KEY NOT NULL,
  "DisplayName" TEXT NOT NULL,
  "CustomerType" TEXT NOT NULL CHECK ("CustomerType" IN ('Student', 'Traveler', 'Business')),
  "City" TEXT NOT NULL,
  "CreatedAt" TEXT NOT NULL,
  "AcquisitionChannel" TEXT NOT NULL CHECK ("AcquisitionChannel" IN ('Instagram ve TikTok', 'Üniversite toplulukları', 'Arkadaş tavsiyesi', 'Google ve web sitesi', 'Restoran iş ortakları', 'Organik uygulama keşfi', 'Doğrudan işletme görüşmesi', 'İşletme tavsiyesi', 'Dijital tanıtım')),
  "Status" TEXT NOT NULL CHECK ("Status" IN ('Enabled', 'Archived'))
) STRICT;

CREATE TABLE "BusinessPartners" (
  "PartnerID" TEXT PRIMARY KEY NOT NULL,
  "CustomerID" TEXT NOT NULL UNIQUE REFERENCES "Customers" ("CustomerID"),
  "BusinessName" TEXT NOT NULL,
  "BusinessType" TEXT NOT NULL CHECK ("BusinessType" IN ('Restaurant', 'Cafe')),
  "City" TEXT NOT NULL,
  "District" TEXT NOT NULL
) STRICT;

CREATE TABLE "Products" (
  "ProductID" TEXT PRIMARY KEY NOT NULL,
  "PartnerID" TEXT REFERENCES "BusinessPartners" ("PartnerID"),
  "ProductName" TEXT NOT NULL,
  "Category" TEXT NOT NULL CHECK ("Category" IN ('Ana yemekler', 'Kahvaltı ve atıştırmalık', 'Çorba ve salata', 'İçecekler', 'Tatlılar')),
  "CurrentPriceKurus" INTEGER NOT NULL CHECK ("CurrentPriceKurus" >= 0),
  "PriceUpdatedAt" TEXT NOT NULL,
  "Active" INTEGER NOT NULL CHECK ("Active" IN (0, 1))
) STRICT;

CREATE TABLE "MealPlans" (
  "MealPlanID" TEXT PRIMARY KEY NOT NULL,
  "CustomerID" TEXT NOT NULL REFERENCES "Customers" ("CustomerID"),
  "PlanDate" TEXT NOT NULL,
  "CreatedAt" TEXT NOT NULL,
  "UpdatedAt" TEXT NOT NULL,
  "PlanStatus" TEXT NOT NULL CHECK ("PlanStatus" IN ('Draft', 'Saved', 'Completed', 'Cancelled')),
  "UsageChannel" TEXT NOT NULL CHECK ("UsageChannel" IN ('Web', 'Mobile')),
  "BudgetKurus" INTEGER NOT NULL CHECK ("BudgetKurus" >= 0),
  "ReserveKurus" INTEGER NOT NULL CHECK ("ReserveKurus" >= 0),
  "SpendingRecordComplete" INTEGER NOT NULL CHECK ("SpendingRecordComplete" IN (0, 1))
) STRICT;

CREATE TABLE "MealPlanItems" (
  "MealPlanItemID" TEXT PRIMARY KEY NOT NULL,
  "MealPlanID" TEXT NOT NULL REFERENCES "MealPlans" ("MealPlanID"),
  "ProductID" TEXT REFERENCES "Products" ("ProductID"),
  "CustomItemName" TEXT,
  "Category" TEXT NOT NULL CHECK ("Category" IN ('Ana yemekler', 'Kahvaltı ve atıştırmalık', 'Çorba ve salata', 'İçecekler', 'Tatlılar')),
  "MealType" TEXT NOT NULL CHECK ("MealType" IN ('Breakfast', 'Lunch', 'Dinner', 'CoffeeDessert')),
  "Quantity" INTEGER NOT NULL CHECK ("Quantity" > 0),
  "UnitPriceAtPlanKurus" INTEGER NOT NULL CHECK ("UnitPriceAtPlanKurus" >= 0),
  "DiscountAmountKurus" INTEGER NOT NULL CHECK ("DiscountAmountKurus" >= 0),
  "ActualAmountKurus" INTEGER CHECK ("ActualAmountKurus" >= 0),
  "RefundAmountKurus" INTEGER NOT NULL DEFAULT 0 CHECK ("RefundAmountKurus" >= 0),
  "ItemStatus" TEXT NOT NULL CHECK ("ItemStatus" IN ('Planned', 'Recorded', 'Voided')),
  "RecordedAt" TEXT
) STRICT;

CREATE TABLE "Interactions" (
  "InteractionID" TEXT PRIMARY KEY NOT NULL,
  "CustomerID" TEXT NOT NULL REFERENCES "Customers" ("CustomerID"),
  "RelatedMealPlanID" TEXT REFERENCES "MealPlans" ("MealPlanID"),
  "InteractionDate" TEXT NOT NULL,
  "Channel" TEXT NOT NULL CHECK ("Channel" IN ('Web', 'Mobile', 'Social', 'Support', 'Direct')),
  "InteractionType" TEXT NOT NULL CHECK ("InteractionType" IN ('AppOpen', 'MenuView', 'Favorite', 'RecommendationView', 'Replan', 'Feedback', 'BusinessContact')),
  "Notes" TEXT NOT NULL,
  "ReplanReason" TEXT CHECK ("ReplanReason" IN ('Beklenenden fazla harcama.', 'Restoranın fiyat değiştirmesi.', 'Yemek tercihinin değişmesi.', 'Günlük bütçenin değişmesi.', 'Restoranın kapalı olması.', 'Konum veya zaman koşullarının değişmesi.', 'Beklenenden az harcama.')),
  "AffectedMealType" TEXT CHECK ("AffectedMealType" IN ('Breakfast', 'Lunch', 'Dinner', 'CoffeeDessert')),
  "PreviousAmountKurus" INTEGER CHECK ("PreviousAmountKurus" >= 0),
  "NewAmountKurus" INTEGER CHECK ("NewAmountKurus" >= 0),
  "PreviousBudgetKurus" INTEGER CHECK ("PreviousBudgetKurus" >= 0),
  "NewBudgetKurus" INTEGER CHECK ("NewBudgetKurus" >= 0)
) STRICT;

CREATE TABLE "Tickets" (
  "TicketID" TEXT PRIMARY KEY NOT NULL,
  "CustomerID" TEXT NOT NULL REFERENCES "Customers" ("CustomerID"),
  "RelatedMealPlanID" TEXT REFERENCES "MealPlans" ("MealPlanID"),
  "RelatedProductID" TEXT REFERENCES "Products" ("ProductID"),
  "CreatedAt" TEXT NOT NULL,
  "Category" TEXT NOT NULL CHECK ("Category" IN ('PriceInfo', 'BudgetIssue', 'MenuInfo', 'Technical', 'Recommendation', 'BusinessInfoUpdate', 'Other')),
  "Priority" TEXT NOT NULL CHECK ("Priority" IN ('Low', 'Medium', 'High')),
  "Status" TEXT NOT NULL CHECK ("Status" IN ('Open', 'InProgress', 'Resolved')),
  "ResolvedAt" TEXT,
  "Description" TEXT NOT NULL,
  "ResolutionNotes" TEXT
) STRICT;

CREATE TABLE "Campaigns" (
  "CampaignID" TEXT PRIMARY KEY NOT NULL,
  "CampaignName" TEXT NOT NULL,
  "TargetCustomerType" TEXT NOT NULL CHECK ("TargetCustomerType" IN ('Student', 'Traveler', 'Business', 'B2C')),
  "TargetSegment" TEXT NOT NULL CHECK ("TargetSegment" IN ('All', 'ActivationPending', 'Existing', 'Potential', 'Listed', 'AtRisk')),
  "StartDate" TEXT NOT NULL,
  "EndDate" TEXT NOT NULL,
  "Channel" TEXT NOT NULL CHECK ("Channel" IN ('Email', 'Push', 'InApp')),
  "BudgetKurus" INTEGER NOT NULL CHECK ("BudgetKurus" >= 0),
  "Status" TEXT NOT NULL CHECK ("Status" IN ('Planned', 'Active', 'Completed', 'Cancelled'))
) STRICT;

CREATE TABLE "CampaignEvents" (
  "EventID" TEXT PRIMARY KEY NOT NULL,
  "CampaignID" TEXT NOT NULL REFERENCES "Campaigns" ("CampaignID"),
  "CustomerID" TEXT NOT NULL REFERENCES "Customers" ("CustomerID"),
  "EventDate" TEXT NOT NULL,
  "EventType" TEXT NOT NULL CHECK ("EventType" IN ('Delivered', 'Opened', 'Clicked'))
) STRICT;

CREATE TABLE "Consents" (
  "ConsentID" TEXT PRIMARY KEY NOT NULL,
  "CustomerID" TEXT NOT NULL REFERENCES "Customers" ("CustomerID"),
  "Channel" TEXT NOT NULL CHECK ("Channel" IN ('Email', 'Push', 'InApp')),
  "PermissionStatus" TEXT NOT NULL CHECK ("PermissionStatus" IN ('Granted', 'Denied')),
  "UpdatedAt" TEXT NOT NULL
) STRICT;

CREATE TABLE "PartnershipHistory" (
  "HistoryID" TEXT PRIMARY KEY NOT NULL,
  "PartnerID" TEXT NOT NULL REFERENCES "BusinessPartners" ("PartnerID"),
  "EventDate" TEXT NOT NULL,
  "EventType" TEXT NOT NULL CHECK ("EventType" IN ('Prospect', 'FirstContact', 'FreeListing', 'Suspended', 'Reactivated', 'MenuVerified', 'PriceUpdated', 'MeaningfulContact')),
  "RelationshipStage" TEXT NOT NULL CHECK ("RelationshipStage" IN ('Potential', 'Contacted', 'Listed', 'Suspended')),
  "Notes" TEXT NOT NULL
) STRICT;

COMMIT;
