import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import QRCode from 'qrcode';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { useTwoFactorActivate, useTwoFactorEnroll } from '../api/mutations';

type Stage = 'idle' | 'qr' | 'codes';

/**
 * Sección «Segundo factor (TOTP)» del perfil (Task 94/D-9408/D-9409).
 *
 * Flujo en tres etapas: enroll (el backend responde el URI otpauth:// que se
 * renderiza como QR) → activate (un código TOTP activa el factor y responde
 * los DIEZ códigos de recuperación en claro, que se muestran UNA SOLA VEZ con
 * copia y descarga) → fin.
 *
 * Nota contractual: el `User` no expone el estado del factor, así que la
 * sección vuelve al estado «Configurar 2FA» al recargar; un factor ya activo
 * responde 422 tipado en el enroll y el toast muestra el mensaje del backend.
 */
export function TwoFactorSection() {
  const { t } = useTranslation('auth');
  const toast = useToast();
  const [stage, setStage] = useState<Stage>('idle');
  const [uri, setUri] = useState('');
  const [qrDataUri, setQrDataUri] = useState('');
  const [code, setCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);

  const enrollMutation = useTwoFactorEnroll();
  const activateMutation = useTwoFactorActivate();

  // QR como SVG embebido en data-URI: sin canvas (funciona en jsdom) y sin
  // dangerouslySetInnerHTML (el SAST del informe de seguridad lo prohíbe).
  useEffect(() => {
    if (!uri) {
      setQrDataUri('');
      return;
    }
    let alive = true;
    QRCode.toString(uri, { type: 'svg', margin: 1 })
      .then((svg) => {
        if (alive) {
          setQrDataUri(`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`);
        }
      })
      .catch(() => {
        if (alive) setQrDataUri('');
      });
    return () => {
      alive = false;
    };
  }, [uri]);

  const copy = async (text: string, key: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      toast.success(t(key));
    } catch {
      toast.error(t(key));
    }
  };

  const onEnroll = async () => {
    try {
      const enrollment = await enrollMutation.mutateAsync();
      setUri(enrollment.uri);
      setCode('');
      setStage('qr');
    } catch {
      // el toast lo maneja la mutación
    }
  };

  const onActivate = async () => {
    if (!code.trim() || activateMutation.isPending) return;
    try {
      const activation = await activateMutation.mutateAsync(code.trim());
      setRecoveryCodes(activation.recovery_codes);
      setStage('codes');
    } catch {
      // el toast lo maneja la mutación
    }
  };

  const downloadCodes = () => {
    const blob = new Blob(
      [`${t('security.recovery_title')}\n\n${recoveryCodes.join('\n')}\n`],
      { type: 'text/plain;charset=utf-8' },
    );
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'sgp-codigos-recuperacion.txt';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="bg-card rounded-lg border border-border p-6">
      <h2 className="text-lg font-semibold text-foreground">{t('security.title')}</h2>
      <p className="text-sm text-muted-foreground mt-1">{t('security.description')}</p>

      {stage === 'idle' && (
        <div className="mt-4">
          <Button onClick={() => void onEnroll()} disabled={enrollMutation.isPending}>
            {enrollMutation.isPending ? t('security.enrolling') : t('security.enroll')}
          </Button>
        </div>
      )}

      {stage === 'qr' && (
        <div className="mt-4 space-y-4">
          <h3 className="text-sm font-medium text-foreground">{t('security.qr_title')}</h3>
          <div className="bg-white p-3 rounded-md border border-border inline-block">
            {qrDataUri ? (
              <img src={qrDataUri} alt={t('security.qr_alt')} className="w-44 h-44" />
            ) : (
              <div className="w-44 h-44 animate-pulse bg-muted rounded" aria-hidden="true" />
            )}
          </div>
          <p className="text-xs text-muted-foreground">{t('security.qr_hint')}</p>
          <div className="flex items-center gap-2">
            <code className="text-xs font-mono break-all bg-muted/50 px-2 py-1 rounded flex-1">
              {uri}
            </code>
            <Button variant="outline" size="sm" onClick={() => void copy(uri, 'security.copied')}>
              {t('security.copy_uri')}
            </Button>
          </div>
          <div>
            <label htmlFor="twofa-activate-code" className="block text-sm font-medium text-foreground mb-1">
              {t('security.code_label')}
            </label>
            <div className="flex items-center gap-2 max-w-xs">
              <Input
                id="twofa-activate-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder={t('two_factor.code_placeholder')}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                disabled={activateMutation.isPending}
              />
              <Button onClick={() => void onActivate()} disabled={!code.trim() || activateMutation.isPending}>
                {activateMutation.isPending ? t('security.activating') : t('security.activate')}
              </Button>
            </div>
          </div>
        </div>
      )}

      {stage === 'codes' && (
        <div className="mt-4 space-y-3">
          <h3 className="text-sm font-medium text-foreground">{t('security.recovery_title')}</h3>
          <p className="text-sm text-warning bg-warning/10 border border-warning/30 rounded-md p-3">
            {t('security.recovery_warning')}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {recoveryCodes.map((c) => (
              <code key={c} className="font-mono text-xs bg-muted/50 border border-border rounded px-2 py-1 text-center">
                {c}
              </code>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => void copy(recoveryCodes.join('\n'), 'security.copied')}
            >
              {t('security.copy_codes')}
            </Button>
            <Button variant="outline" onClick={downloadCodes}>
              {t('security.download_codes')}
            </Button>
            <Button onClick={() => setStage('idle')}>{t('security.done')}</Button>
          </div>
        </div>
      )}
    </section>
  );
}
