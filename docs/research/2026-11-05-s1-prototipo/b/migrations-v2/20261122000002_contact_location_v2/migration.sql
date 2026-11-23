ALTER TABLE "CvContact" ADD COLUMN "city" TEXT, ADD COLUMN "country" TEXT;

UPDATE "CvContact"
SET "city" = CASE WHEN strpos("location", ',') > 0 THEN trim(regexp_replace("location", ',[^,]*$', '')) ELSE trim("location") END,
    "country" = CASE WHEN strpos("location", ',') > 0 THEN trim(substring("location" from '[^,]*$')) END
WHERE "location" IS NOT NULL;

ALTER TABLE "CvContact" DROP COLUMN "location";
