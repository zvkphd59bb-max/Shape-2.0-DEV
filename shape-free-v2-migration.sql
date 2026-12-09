-- SHAPE 2.0 DEV — migração segura para os módulos Free
-- Execute no projeto Supabase DEV (zedmkgyymidzilhlptnt), SQL Editor.
-- Não apaga registros existentes.
begin;

-- O SQL anterior aceitava somente food/training/evolution.
-- Expandimos os módulos para os nomes usados pelo app Free.
alter table public.shape_records
  drop constraint if exists shape_records_module_check;

alter table public.shape_records
  add constraint shape_records_module_check
  check (module in ('food','training','evolution','nutrition','goals','profile'));

-- Mantém RLS e políticas existentes; garante RLS ligado.
alter table public.shape_records enable row level security;

grant select, insert, update, delete on public.shape_records to authenticated;

commit;

-- Verificação:
select module, count(*) as registros
from public.shape_records
group by module
order by module;
