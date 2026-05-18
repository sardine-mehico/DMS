ALTER TABLE "settings"
  ADD COLUMN IF NOT EXISTS "doc_types" jsonb DEFAULT '["Receipt","Tax Invoice","Invoice","Statement","Certificate","Card","Licence","Policy","Contract","Notice","Letter","Other"]'::jsonb,
  ADD COLUMN IF NOT EXISTS "owners" jsonb DEFAULT '["Sam","Sarah","Eli","Mia","Family","Office PC Cleaning"]'::jsonb,
  ADD COLUMN IF NOT EXISTS "categories" jsonb DEFAULT '{"Identity":["Passport","Birth Certificate","Driver''s Licence","Medicare","Working with Children"],"Financial":["Tax Return","Bank Statement","Investment","Superannuation","Loan"],"Insurance":["Health","Vehicle","Home & Contents","Business","Life"],"Property":["Mortgage","Council Rates","Utility Bill","Lease","Strata"],"Vehicle":["Registration","Service","Insurance","Toll Account"],"Business":["ABN/ASIC","Compliance","Contract","Receipt","Invoice","Payroll"],"Medical":["Prescription","Report","Vaccination"],"Education":["Report Card","Certificate","Enrolment"],"Warranty":["Appliance","Electronics","Tools"],"Other":["General"]}'::jsonb;

UPDATE "settings"
  SET
    "doc_types" = COALESCE("doc_types", '["Receipt","Tax Invoice","Invoice","Statement","Certificate","Card","Licence","Policy","Contract","Notice","Letter","Other"]'::jsonb),
    "owners" = COALESCE("owners", '["Sam","Sarah","Eli","Mia","Family","Office PC Cleaning"]'::jsonb),
    "categories" = COALESCE("categories", '{"Identity":["Passport","Birth Certificate","Driver''s Licence","Medicare","Working with Children"],"Financial":["Tax Return","Bank Statement","Investment","Superannuation","Loan"],"Insurance":["Health","Vehicle","Home & Contents","Business","Life"],"Property":["Mortgage","Council Rates","Utility Bill","Lease","Strata"],"Vehicle":["Registration","Service","Insurance","Toll Account"],"Business":["ABN/ASIC","Compliance","Contract","Receipt","Invoice","Payroll"],"Medical":["Prescription","Report","Vaccination"],"Education":["Report Card","Certificate","Enrolment"],"Warranty":["Appliance","Electronics","Tools"],"Other":["General"]}'::jsonb)
  WHERE "id" = 1;
