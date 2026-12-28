-- Milestone 10b — editing an outfit suggestion, and no empty outfits after a
-- wardrobe item is deleted.

-- ---------------------------------------------------------------------------
-- Editing. updated_at also moves when the owner decides on an outfit, so an
-- edit gets its own timestamp.
-- ---------------------------------------------------------------------------
alter table public.outfit_suggestions add column edited_at timestamptz;

-- Replaces a suggestion's title, notes and items in one transaction. Likes,
-- comments and the owner's decision stay. Only the server calls this, after
-- checking the guest session or the owner's login; the author still has to
-- match here.
create or replace function public.update_outfit_suggestion(
  p_suggestion_id uuid,
  p_request_id uuid,
  p_guest_identity_id uuid,
  p_owner_id uuid,
  p_title text,
  p_notes text,
  p_items jsonb
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  request_status text;
begin
  if num_nonnulls(p_guest_identity_id, p_owner_id) <> 1 then
    raise exception 'exactly one author is required' using errcode = 'invalid_parameter_value';
  end if;
  if jsonb_array_length(p_items) = 0 then
    raise exception 'an outfit needs at least one item' using errcode = 'invalid_parameter_value';
  end if;

  -- Locks both rows, so the request can't finish halfway through an edit.
  select r.status into request_status
    from public.outfit_suggestions s
    join public.styling_requests r on r.id = s.request_id
   where s.id = p_suggestion_id
     and s.request_id = p_request_id
     and (s.guest_identity_id = p_guest_identity_id or s.owner_id = p_owner_id)
     for update;

  if not found then
    raise exception 'suggestion not found' using errcode = 'no_data_found';
  end if;
  if request_status = 'finished' then
    raise exception 'styling request is finished' using errcode = 'check_violation';
  end if;

  update public.outfit_suggestions
     set title = p_title, notes = p_notes, edited_at = now()
   where id = p_suggestion_id;

  delete from public.outfit_suggestion_items where suggestion_id = p_suggestion_id;
  insert into public.outfit_suggestion_items (suggestion_id, clothing_item_id, slot, sort_order)
  select p_suggestion_id, (e ->> 'item_id')::uuid, e ->> 'slot', coalesce((e ->> 'sort_order')::integer, 0)
  from jsonb_array_elements(p_items) as e;
end;
$$;

revoke execute on function public.update_outfit_suggestion(uuid, uuid, uuid, uuid, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.update_outfit_suggestion(uuid, uuid, uuid, uuid, text, text, jsonb)
  to service_role;

-- ---------------------------------------------------------------------------
-- Deleting a wardrobe item removes it from every outfit. An outfit that loses
-- its last item goes too. Checked at the end of the transaction, because an
-- edit removes the old items before adding the new ones. Runs as the function
-- owner: the wardrobe owner may not delete a guest's suggestion directly.
-- ---------------------------------------------------------------------------
create or replace function public.delete_emptied_suggestion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.outfit_suggestions s
   where s.id = old.suggestion_id
     and not exists (
       select 1 from public.outfit_suggestion_items i where i.suggestion_id = s.id
     );
  return null;
end;
$$;

revoke execute on function public.delete_emptied_suggestion() from public, anon, authenticated;

create constraint trigger outfit_suggestion_items_delete_emptied
  after delete on public.outfit_suggestion_items
  deferrable initially deferred
  for each row execute function public.delete_emptied_suggestion();
