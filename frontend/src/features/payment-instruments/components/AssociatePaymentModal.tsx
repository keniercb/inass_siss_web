import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { SearchSelect } from '@/components/ui/SearchSelect';
import { useAssociateInstrumentPayment } from '../api/mutations';
import { ledgerStatusForType } from '../api/queries';
import type { PaymentInstrument } from '../api/schemas';
import { http } from '@/lib/http';

interface LedgerPaymentOption {
  id: number;
  payment?: { period?: string | null };
  amount?: string | null;
  status?: string | null;
}

/**
 * Modal para asociar un pago del ledger al instrumento.
 * Disponible solo en estado `created` (el botón se oculta fuera de ese estado).
 *
 * Los candidatos salen de GET /payments filtrados por el BACKEND con el
 * pensionado del instrumento y el estado que exige su tipo (Task 89/D-8901:
 * «Pago provisional» toma pagos provitional, «Cheque electrónico» pagos
 * expired) — el endpoint no tiene búsqueda por texto, el filtro por display
 * del query es UI. Las opciones muestran solo datos de negocio (período e
 * importe), sin el id del pago. La compatibilidad restante (422/409/428) la
 * valida el backend al asociar.
 */
export function AssociatePaymentModal({
  instrumentId,
  pensionerId,
  type,
  updatedAt,
  onClose,
}: {
  instrumentId: number | string;
  pensionerId?: number;
  type?: PaymentInstrument['type'];
  /** `updated_at` del instrumento (validador If-Match). */
  updatedAt?: string | null;
  onClose: () => void;
}) {
  const { t } = useTranslation('payment-instruments');
  const { t: tc } = useTranslation('common');
  const mutation = useAssociateInstrumentPayment(instrumentId, updatedAt);
  const [paymentId, setPaymentId] = useState<number>(0);

  async function submit() {
    try {
      await mutation.mutateAsync({ payment_id: paymentId });
      onClose();
    } catch {
      // el toast lo maneja la mutación
    }
  }

  return (
    <Dialog open onClose={onClose} title={t('associate.title')} size="md">
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1">{t('associate.payment')} *</label>
          <SearchSelect
            value={paymentId || undefined}
            onChange={(v) => setPaymentId(Number(v) || 0)}
            loadOptions={async (q) => {
              const r = await http.get<{ data: LedgerPaymentOption[] }>('/payments', {
                params: {
                  per_page: 100,
                  ...(pensionerId != null && { pensioner_id: pensionerId }),
                  ...(type && { status: ledgerStatusForType(type) }),
                },
              });
              const needle = q.trim().toLowerCase();
              return (r.data.data ?? [])
                .map((p) => ({
                  value: p.id,
                  label: `${p.payment?.period ?? '—'} · ${p.amount ?? '—'}`,
                }))
                .filter((o) => !needle || o.label.toLowerCase().includes(needle));
            }}
            placeholder={tc('actions.select')}
            required
          />
          <p className="text-xs text-muted-foreground mt-1">{t('associate.payment_hint')}</p>
        </div>

        <div className="flex justify-end gap-2 pt-4 border-t border-border">
          <Button variant="outline" onClick={onClose}>{tc('actions.cancel')}</Button>
          <Button disabled={!paymentId || mutation.isPending} onClick={submit}>
            {mutation.isPending ? tc('status.loading') + '…' : t('associate.confirm')}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
