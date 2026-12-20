do $$
declare
  v_org_id uuid;
  v_branch_id uuid;
  v_department_id uuid;
begin
  select id into v_org_id
  from public.organizations
  where slug = 'astercare-demo';

  select id into v_branch_id
  from public.hospital_branches
  where organization_id = v_org_id and name = 'Central Campus';

  select id into v_department_id
  from public.departments
  where organization_id = v_org_id and name = 'General Medicine';

  insert into public.inventory_items (
    organization_id, branch_id, name, category, description,
    quantity, unit, minimum_threshold, expiry_date, supplier_name
  )
  values
    (v_org_id, v_branch_id, 'Paracetamol 500 mg', 'Medicine', 'Analgesic tablets', 480, 'tablets', 100, date '2027-03-31', 'Medicare Pharma'),
    (v_org_id, v_branch_id, 'Amoxicillin 250 mg', 'Medicine', 'Antibiotic capsules', 38, 'capsules', 75, date '2026-10-31', 'HealthFirst Pharma'),
    (v_org_id, v_branch_id, 'Disposable Syringe 5 ml', 'Consumable', 'Sterile single-use syringe', 620, 'pieces', 150, null, 'SafeCare Supplies'),
    (v_org_id, v_branch_id, 'N95 Respirator Mask', 'Protective Equipment', 'Respiratory protection', 72, 'pieces', 100, date '2027-08-30', 'CareShield'),
    (v_org_id, v_branch_id, 'Blood Collection Tube', 'Laboratory', 'EDTA vacuum tube', 18, 'pieces', 50, date '2026-12-31', 'LabLine Diagnostics'),
    (v_org_id, v_branch_id, 'Portable ECG Monitor', 'Equipment', 'Bedside cardiac monitor', 4, 'units', 2, null, 'CardioTech')
  on conflict do nothing;

  insert into public.hospital_beds (
    organization_id, branch_id, department_id, ward, floor,
    bed_number, bed_type, status
  )
  values
    (v_org_id, v_branch_id, v_department_id, 'General Ward A', 'Ground Floor', 'A-101', 'General', 'occupied'),
    (v_org_id, v_branch_id, v_department_id, 'General Ward A', 'Ground Floor', 'A-102', 'General', 'available'),
    (v_org_id, v_branch_id, v_department_id, 'General Ward A', 'Ground Floor', 'A-103', 'General', 'available'),
    (v_org_id, v_branch_id, v_department_id, 'General Ward B', 'Ground Floor', 'B-201', 'General', 'reserved'),
    (v_org_id, v_branch_id, v_department_id, 'ICU', 'First Floor', 'ICU-01', 'ICU', 'occupied'),
    (v_org_id, v_branch_id, v_department_id, 'ICU', 'First Floor', 'ICU-02', 'ICU', 'available'),
    (v_org_id, v_branch_id, v_department_id, 'ICU', 'First Floor', 'ICU-03', 'ICU', 'under_maintenance'),
    (v_org_id, v_branch_id, v_department_id, 'Maternity', 'Second Floor', 'MAT-01', 'Private', 'available'),
    (v_org_id, v_branch_id, v_department_id, 'Maternity', 'Second Floor', 'MAT-02', 'Private', 'occupied'),
    (v_org_id, v_branch_id, v_department_id, 'Pediatrics', 'Second Floor', 'PED-01', 'Pediatric', 'available')
  on conflict (organization_id, branch_id, ward, bed_number) do update
    set department_id = excluded.department_id,
        floor = excluded.floor,
        bed_type = excluded.bed_type,
        status = excluded.status,
        updated_at = now();
end $$;
