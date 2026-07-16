-- Extensions used by later migrations.
-- pgcrypto: gen_random_uuid() for primary keys.
-- btree_gist: required for EXCLUDE USING gist constraints on scalar (non-range) columns
-- combined with range overlap checks, used in class_schedule and reservations.
create extension if not exists pgcrypto;
create extension if not exists btree_gist;
