import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { http } from '@/lib/http';
import { useToast } from '@/components/ui/Toast';
import { useApiError } from '@/lib/api-error';
import { ifMatchHeaders, resolveDeleteTarget, type IfMatchEntity } from '@/lib/if-match';
import type { components } from '@/types/api';
import type { CreateUserInput, UpdateUserInput, ResetPasswordInput } from '../schemas/user.schema';

type User = components['schemas']['User'];
interface ApiResponse<T> { data: T; }

export function useCreateUser() {
  const qc = useQueryClient();
  const { t } = useTranslation('users');
  const toast = useToast();
  const { toastApiError } = useApiError();
  return useMutation({
    mutationFn: async (input: CreateUserInput) => {
      const r = await http.post<ApiResponse<User>>('/users', input);
      return r.data.data;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['users', 'list'] }); toast.success(t('create.success')); },
    onError: (err: unknown) => {
      toastApiError(err, {
        title: t('create.error'),
        fallbackDetail: t('create.duplicate'),
        silent422: true,
      });
    },
  });
}

export function useUpdateUser() {
  const qc = useQueryClient();
  const { t } = useTranslation('users');
  const toast = useToast();
  const { toastApiError } = useApiError();
  return useMutation({
    mutationFn: async ({ id, input, user }: { id: number | string; input: UpdateUserInput; user?: User | null }) => {
      const r = await http.patch<ApiResponse<User>>(`/users/${id}`, input, {
        headers: ifMatchHeaders(user),
      });
      return r.data.data;
    },
    onSuccess: (resource, { id }) => {
      qc.invalidateQueries({ queryKey: ['users', 'list'] });
      qc.setQueryData(['users', 'detail', id], resource);
      toast.success(t('update.success'));
    },
    onError: (err: unknown) => {
      toastApiError(err, {
        title: t('update.error'),
        silent422: true,
      });
    },
  });
}

export function useDeleteUser() {
  const qc = useQueryClient();
  const { t } = useTranslation('users');
  const toast = useToast();
  const { toastApiError } = useApiError();
  return useMutation({
    mutationFn: async (input: User | IfMatchEntity | number | string) => {
      const { id, source } = resolveDeleteTarget(input as User & IfMatchEntity);
      await http.delete(`/users/${id}`, { headers: ifMatchHeaders(source) });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['users', 'list'] }); toast.success(t('delete.success')); },
    onError: (err: unknown) => {
      toastApiError(err, { title: t('delete.error') });
    },
  });
}

export function useRestoreUser() {
  const qc = useQueryClient();
  const { t } = useTranslation('users');
  const toast = useToast();
  const { toastApiError } = useApiError();
  return useMutation({
    mutationFn: async (input: User | IfMatchEntity | number | string) => {
      const { id, source } = resolveDeleteTarget(input as User & IfMatchEntity);
      await http.post(`/users/${id}/restore`, undefined, { headers: ifMatchHeaders(source) });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['users', 'list'] }); toast.success(t('restore.success')); },
    onError: (err: unknown) => {
      toastApiError(err, { title: t('restore.error') });
    },
  });
}

export function useUnlockUser() {
  const qc = useQueryClient();
  const { t } = useTranslation('users');
  const toast = useToast();
  const { toastApiError } = useApiError();
  return useMutation({
    mutationFn: async (input: User | IfMatchEntity | number | string) => {
      const { id, source } = resolveDeleteTarget(input as User & IfMatchEntity);
      await http.post(`/users/${id}/unlock`, undefined, { headers: ifMatchHeaders(source) });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['users', 'list'] }); toast.success(t('unlock.success')); },
    onError: (err: unknown) => {
      toastApiError(err, { title: t('unlock.error') });
    },
  });
}

export function useResetPassword() {
  const { t } = useTranslation('users');
  const toast = useToast();
  const { toastApiError } = useApiError();
  return useMutation({
    mutationFn: async ({ id, input, user }: { id: number | string; input: ResetPasswordInput; user?: User | null }) => {
      await http.patch(`/users/${id}/password`, input, { headers: ifMatchHeaders(user) });
    },
    onSuccess: () => { toast.success(t('reset_password.success')); },
    onError: (err: unknown) => {
      toastApiError(err, { title: t('reset_password.error') });
    },
  });
}
