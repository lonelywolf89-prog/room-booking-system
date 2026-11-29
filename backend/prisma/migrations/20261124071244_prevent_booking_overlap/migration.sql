CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "Booking" ADD CONSTRAINT "Booking_no_confirmed_overlap" EXCLUDE USING gist ( "roomId" WITH =, tsrange("startTime", "endTime", '[)') WITH && ) WHERE ("status" = 'CONFIRMED');