import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useUserForm } from '../useUserForm';
import { buildInitialFormData, PERMISSIONS_META, type ManagedUser } from '../../components/users/usersMeta';

const delegate: ManagedUser = {
  id: 1, username: 'delegate', email: '', first_name: '', last_name: '',
  is_superuser: false, is_active: true,
  profile: { role: 'CAISSIER', allowed_menus: ['caisse'], can_close_cash: true },
};

describe('Named cash closure delegation', () => {
  it('is denied by default and excluded from group and role permission presets', () => {
    expect(buildInitialFormData().can_close_cash).toBe(false);
    expect(PERMISSIONS_META.map(permission => permission.key)).not.toContain('can_close_cash');
  });

  it('loads the individual delegation for editing and resets it for a new user', () => {
    const { result } = renderHook(() => useUserForm([]));
    act(() => result.current.initForEdit(delegate));
    expect(result.current.formData.can_close_cash).toBe(true);
    act(() => result.current.initForCreate());
    expect(result.current.formData.can_close_cash).toBe(false);
  });

  it('does not copy delegation from another user', () => {
    const { result } = renderHook(() => useUserForm([]));
    act(() => result.current.copyFromUser(delegate));
    expect(result.current.formData.can_close_cash).toBe(false);
  });

  it('preserves an explicit individual delegation when changing the role or group', () => {
    const { result } = renderHook(() => useUserForm([]));
    act(() => result.current.initForEdit(delegate));
    act(() => result.current.applyRole('VENDEUR'));
    expect(result.current.formData.can_close_cash).toBe(true);
    act(() => result.current.applyGroupe({
      id: 1, name: 'Vendeurs', description: '', is_system: false,
      role_metier: 'VENDEUR', allowed_menus: [], max_discount_rate: 0,
    }));
    expect(result.current.formData.can_close_cash).toBe(true);
  });
});
