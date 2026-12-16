-- Supplier accounts.
--
-- Before this migration a supplier row was created anonymously from the browser
-- and left unverified until an admin flipped is_verified. Suppliers now sign up
-- with email + password and the API (service role) owns the write. One auth user
-- owns at most one supplier row.
--
-- Rows created before this migration keep owner_user_id = null and stay
-- admin-managed.

alter table public.suppliers
  add column if not exists owner_user_id uuid unique references auth.users(id) on delete cascade,
  add column if not exists email text,
  add column if not exists address_line1 text,
  add column if not exists address_line2 text,
  add column if not exists state text,
  add column if not exists postal_pincode text;

create index if not exists suppliers_owner_idx on public.suppliers (owner_user_id);

-- ---------------------------------------------------------------- suppliers
drop policy if exists "Owners can read their supplier" on public.suppliers;
create policy "Owners can read their supplier"
  on public.suppliers for select
  using (owner_user_id = auth.uid());

drop policy if exists "Owners can update their supplier" on public.suppliers;
create policy "Owners can update their supplier"
  on public.suppliers for update
  using (owner_user_id = auth.uid())
  with check (owner_user_id = auth.uid());

-- Public read stays limited to verified rows (unchanged behaviour).
drop policy if exists "Public can read verified suppliers" on public.suppliers;
create policy "Public can read verified suppliers"
  on public.suppliers for select
  using (is_verified = true);

-- Writes now go through the API with the service role, so the anonymous
-- registration policies are no longer needed.
drop policy if exists "Public can register pending suppliers" on public.suppliers;
drop policy if exists "Public can add contacts to pending suppliers" on public.supplier_contacts;
drop policy if exists "Public can add products to pending suppliers" on public.supplier_products;
drop function if exists public.supplier_is_pending(uuid);

-- -------------------------------------------------------------- contacts
drop policy if exists "Owners can read own supplier contacts" on public.supplier_contacts;
create policy "Owners can read own supplier contacts"
  on public.supplier_contacts for select
  using (
    exists (
      select 1 from public.suppliers s
      where s.id = supplier_id and s.owner_user_id = auth.uid()
    )
  );

drop policy if exists "Owners can insert own supplier contacts" on public.supplier_contacts;
create policy "Owners can insert own supplier contacts"
  on public.supplier_contacts for insert
  with check (
    exists (
      select 1 from public.suppliers s
      where s.id = supplier_id and s.owner_user_id = auth.uid()
    )
  );

drop policy if exists "Owners can update own supplier contacts" on public.supplier_contacts;
create policy "Owners can update own supplier contacts"
  on public.supplier_contacts for update
  using (
    exists (
      select 1 from public.suppliers s
      where s.id = supplier_id and s.owner_user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.suppliers s
      where s.id = supplier_id and s.owner_user_id = auth.uid()
    )
  );

drop policy if exists "Owners can delete own supplier contacts" on public.supplier_contacts;
create policy "Owners can delete own supplier contacts"
  on public.supplier_contacts for delete
  using (
    exists (
      select 1 from public.suppliers s
      where s.id = supplier_id and s.owner_user_id = auth.uid()
    )
  );

-- -------------------------------------------------------------- products
drop policy if exists "Owners can read own supplier products" on public.supplier_products;
create policy "Owners can read own supplier products"
  on public.supplier_products for select
  using (
    exists (
      select 1 from public.suppliers s
      where s.id = supplier_id and s.owner_user_id = auth.uid()
    )
  );

drop policy if exists "Owners can insert own supplier products" on public.supplier_products;
create policy "Owners can insert own supplier products"
  on public.supplier_products for insert
  with check (
    exists (
      select 1 from public.suppliers s
      where s.id = supplier_id and s.owner_user_id = auth.uid()
    )
  );

drop policy if exists "Owners can update own supplier products" on public.supplier_products;
create policy "Owners can update own supplier products"
  on public.supplier_products for update
  using (
    exists (
      select 1 from public.suppliers s
      where s.id = supplier_id and s.owner_user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.suppliers s
      where s.id = supplier_id and s.owner_user_id = auth.uid()
    )
  );

drop policy if exists "Owners can delete own supplier products" on public.supplier_products;
create policy "Owners can delete own supplier products"
  on public.supplier_products for delete
  using (
    exists (
      select 1 from public.suppliers s
      where s.id = supplier_id and s.owner_user_id = auth.uid()
    )
  );
