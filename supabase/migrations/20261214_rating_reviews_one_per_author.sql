-- One review per user per target.
-- Run this once in the Supabase SQL editor. The web client also updates the author's
-- existing row before inserting, so the app works without this index — but only the
-- index makes "one per user" a database guarantee under concurrent submits.
--
-- Applying this also constrains the Android client (same table). Android's local
-- rating sheet allows editing, so the constraint matches its intended behaviour.
create unique index if not exists rating_reviews_one_per_author_idx
    on public.rating_reviews (target_type, target_id, author_id);
