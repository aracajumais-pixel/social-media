import React, { useEffect, useMemo, useState } from 'react';
import {
  BirthdayBackground,
  BirthdayElementSet,
  BirthdayGroup,
  BirthdayInvite,
  BirthdayMessage,
  BirthdayPerson,
  BirthdayPhotoTransform,
  ClientProject,
  SocialMediaUser,
} from '../types';
import {
  BirthdayInteractiveCanvas,
  EditableBirthdayElementKey,
} from './BirthdayInteractiveCanvas';
import {
  computeAutoFaceFraming,
  fileToOptimizedDataUrl,
  formatBirthdayDay,
  getDefaultElementSet,
  PORTUGUESE_MONTHS_SHORT,
  renderBirthdayArtToDataUrl,
} from '../utils/birthdayCanvas';
import {
  hasSupabaseCredentials,
  openBirthdayInviteInSupabase,
  submitBirthdayInviteCardInSupabase,
} from '../lib/supabase';
import {
  openLocalBirthdayInvite,
  submitLocalBirthdayInviteCard,
} from '../lib/serverSync';
import {
  AlertCircle,
  Cake,
  CheckCircle2,
  Download,
  Loader2,
  Lock,
  Sparkles,
  Upload,
  Wand2,
} from 'lucide-react';

interface BirthdayInviteGuestViewProps {
  token: string;
}

function getOrCreateTabSessionKey(token: string): string {
  const storageKey = `social_saas_bday_invite_tab_${token}`;
  try {
    const existing = sessionStorage.getItem(storageKey);
    if (existing) return existing;
    const generated =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `tab-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem(storageKey, generated);
    return generated;
  } catch {
    return `tab-${Date.now()}`;
  }
}

export const BirthdayInviteGuestView: React.FC<BirthdayInviteGuestViewProps> = ({ token }) => {
  const [sessionKey] = useState<string>(() => getOrCreateTabSessionKey(token));
  const [status, setStatus] = useState<'loading' | 'ready' | 'blocked' | 'submitted'>('loading');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [usedBackend, setUsedBackend] = useState<'supabase' | 'local'>('supabase');

  const [invite, setInvite] = useState<BirthdayInvite | null>(null);
  const [client, setClient] = useState<ClientProject | null>(null);
  const [socialMedia, setSocialMedia] = useState<SocialMediaUser | null>(null);
  const [backgrounds, setBackgrounds] = useState<BirthdayBackground[]>([]);
  const [groups, setGroups] = useState<BirthdayGroup[]>([]);
  const [messages, setMessages] = useState<BirthdayMessage[]>([]);

  // Form state
  const [name, setName] = useState('');
  const [birthDay, setBirthDay] = useState<number>(new Date().getDate());
  const [birthMonth, setBirthMonth] = useState<number>(new Date().getMonth() + 1);
  const [groupId, setGroupId] = useState<string>('');
  const [messageId, setMessageId] = useState<string>('');
  const [photoUrl, setPhotoUrl] = useState<string>('');
  const [photoTransform, setPhotoTransform] = useState<BirthdayPhotoTransform>({
    scale: 1.1,
    offsetX: 0,
    offsetY: 0,
  });
  const [elementOverrides, setElementOverrides] = useState<BirthdayElementSet | undefined>(undefined);
  const [selectedElement, setSelectedElement] = useState<EditableBirthdayElementKey | null>(null);

  const [isFraming, setIsFraming] = useState(false);
  const [framingNote, setFramingNote] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [renderedCardDataUrl, setRenderedCardDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    (async () => {
      setStatus('loading');
      setErrorMsg('');

      let res: {
        ok: boolean;
        reason?: string;
        error?: string;
        missingRpc?: boolean;
        invite?: BirthdayInvite;
        client?: ClientProject;
        socialMedia?: SocialMediaUser | null;
        backgrounds?: BirthdayBackground[];
        groups?: BirthdayGroup[];
        messages?: BirthdayMessage[];
      } | null = null;

      if (hasSupabaseCredentials()) {
        const sbRes = await openBirthdayInviteInSupabase(token, sessionKey);
        if (!sbRes.missingRpc) {
          res = sbRes;
          if (sbRes.ok) setUsedBackend('supabase');
        }
      }

      if (!res || (!res.ok && res.missingRpc)) {
        const localRes = await openLocalBirthdayInvite(token, sessionKey);
        if (localRes) {
          res = localRes;
          if (localRes.ok) setUsedBackend('local');
        }
      }

      if (!active) return;

      if (!res || !res.ok || !res.client) {
        setErrorMsg(
          res?.error ||
            'Este link de convite de uso único não foi encontrado, já foi utilizado ou expirou.'
        );
        setStatus('blocked');
        return;
      }

      const loadedGroups = res.groups || [];
      const loadedMessages = res.messages || [];
      setInvite(res.invite || null);
      setClient(res.client);
      setSocialMedia(res.socialMedia || null);
      setBackgrounds(res.backgrounds || []);
      setGroups(loadedGroups);
      setMessages(loadedMessages);

      if (res.invite?.invitedName) {
        setName(res.invite.invitedName);
      }
      const initialGrpId =
        (res.invite?.defaultGroupId && loadedGroups.some((g) => g.id === res.invite?.defaultGroupId)
          ? res.invite.defaultGroupId
          : loadedGroups[0]?.id) || '';
      setGroupId(initialGrpId);

      const chosenGrp = loadedGroups.find((g) => g.id === initialGrpId);
      const initialMsgId =
        (chosenGrp?.defaultMessageId && loadedMessages.some((m) => m.id === chosenGrp.defaultMessageId)
          ? chosenGrp.defaultMessageId
          : loadedMessages[0]?.id) || '';
      setMessageId(initialMsgId);
      setStatus('ready');
    })();

    return () => {
      active = false;
    };
  }, [token, sessionKey]);

  const activeGroup = useMemo(
    () => groups.find((g) => g.id === groupId) || groups[0] || null,
    [groups, groupId]
  );

  const activeBackground = useMemo(() => {
    if (activeGroup) {
      const bg = backgrounds.find((b) => b.id === activeGroup.backgroundId);
      if (bg) return bg;
    }
    return backgrounds[0] || null;
  }, [activeGroup, backgrounds]);

  const activeMessage = useMemo(
    () => messages.find((m) => m.id === messageId) || messages[0] || null,
    [messages, messageId]
  );

  const activeElements: BirthdayElementSet = useMemo(() => {
    if (elementOverrides) return elementOverrides;
    if (activeBackground?.defaultElements) return activeBackground.defaultElements;
    return getDefaultElementSet({ x: 20, y: 14, width: 60, height: 50 });
  }, [elementOverrides, activeBackground]);

  const previewPerson: BirthdayPerson = useMemo(
    () => ({
      id: `guest-preview-${token}`,
      clientProjectId: client?.id || '',
      name: name.trim() || 'Seu Nome',
      birthDay: Math.max(1, Math.min(31, Number(birthDay) || 1)),
      birthMonth: Math.max(1, Math.min(12, Number(birthMonth) || 1)),
      groupId: activeGroup?.id || '',
      messageId: activeMessage?.id || '',
      photoUrl,
      photoTransform,
      elementOverrides,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }),
    [token, client?.id, name, birthDay, birthMonth, activeGroup?.id, activeMessage?.id, photoUrl, photoTransform, elementOverrides]
  );

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsFraming(true);
    setFramingNote('Otimizando foto e enquadrando rosto...');
    setErrorMsg('');
    try {
      const { dataUrl } = await fileToOptimizedDataUrl(file, 960, false, 0.84);
      setPhotoUrl(dataUrl);
      try {
        const res = await fetch('/api/birthdays/analyze-framing', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            personPhotoBase64: dataUrl,
            cutoutRect: activeBackground?.cutoutRect,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          const framed = computeAutoFaceFraming(
            data.faceBox || { ymin: 120, xmin: 280, ymax: 620, xmax: 720 },
            data.notes
          );
          setPhotoTransform(framed);
          setFramingNote(
            data.source === 'gemini'
              ? '✨ Rosto detectado e enquadrado automaticamente!'
              : '✓ Foto centralizada na moldura.'
          );
        } else {
          setPhotoTransform(computeAutoFaceFraming({ ymin: 120, xmin: 280, ymax: 620, xmax: 720 }));
          setFramingNote('✓ Foto carregada na moldura.');
        }
      } catch {
        setPhotoTransform(computeAutoFaceFraming({ ymin: 120, xmin: 280, ymax: 620, xmax: 720 }));
        setFramingNote('✓ Foto carregada na moldura.');
      }
    } catch {
      setErrorMsg('Não foi possível carregar essa foto. Tente outra imagem JPG ou PNG.');
    } finally {
      e.target.value = '';
      setIsFraming(false);
    }
  };

  const handleConfirmAndSaveCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!client) return;
    const cleanName = name.trim();
    if (!cleanName) {
      setErrorMsg('Digite seu nome completo para gerar o card.');
      return;
    }
    if (!photoUrl) {
      setErrorMsg('Envie sua foto antes de finalizar o card.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');
    try {
      const personToSave: BirthdayPerson = {
        ...previewPerson,
        id: `bday-inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
      };

      const res =
        usedBackend === 'supabase'
          ? await submitBirthdayInviteCardInSupabase({ token, sessionKey, person: personToSave })
          : await submitLocalBirthdayInviteCard({ token, sessionKey, person: personToSave });

      if (!res.ok) {
        setErrorMsg(res.error || 'Não foi possível salvar seu card. Este link pode já ter sido utilizado.');
        return;
      }

      if (activeBackground) {
        try {
          const dataUrl = await renderBirthdayArtToDataUrl({
            background: activeBackground,
            person: personToSave,
            messageText: activeMessage?.text || '',
          });
          setRenderedCardDataUrl(dataUrl);
        } catch {
          // download fallback handled below
        }
      }

      try {
        sessionStorage.removeItem(`social_saas_bday_invite_tab_${token}`);
      } catch {}
      setStatus('submitted');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDownloadCard = async () => {
    let dataUrl = renderedCardDataUrl;
    if (!dataUrl && activeBackground) {
      dataUrl = await renderBirthdayArtToDataUrl({
        background: activeBackground,
        person: previewPerson,
        messageText: activeMessage?.text || '',
      });
      setRenderedCardDataUrl(dataUrl);
    }
    if (!dataUrl) return;

    const monthStr = String(Math.max(1, Math.min(12, Math.floor(Number(birthMonth) || 1)))).padStart(2, '0');
    const dayStr = formatBirthdayDay(birthDay);
    const safeName = (name || 'aniversariante')
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${monthStr}-${dayStr}-${safeName || 'aniversariante'}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 flex flex-col items-center justify-center gap-3 p-6">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-400" />
        <p className="text-xs text-slate-400 font-medium">Validando seu convite exclusivo de uso único...</p>
      </div>
    );
  }

  if (status === 'blocked') {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 text-center space-y-4 shadow-2xl">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-base font-extrabold text-white">Convite de Uso Único Indisponível</h2>
          <p className="text-xs text-slate-400 leading-relaxed">{errorMsg}</p>
          <button
            type="button"
            onClick={() => {
              window.history.replaceState({}, '', '/');
              window.location.reload();
            }}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold"
          >
            Ir para Tela Inicial
          </button>
        </div>
      </div>
    );
  }

  if (status === 'submitted') {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="max-w-lg w-full bg-slate-900 border border-emerald-500/40 rounded-3xl p-6 sm:p-8 text-center space-y-5 shadow-2xl">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-extrabold text-white">Card Gerado com Sucesso!</h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              Seus dados e sua foto foram enviados para <strong>{client?.name}</strong> e este link de convite de uso único foi encerrado.
            </p>
          </div>

          {renderedCardDataUrl && (
            <div className="rounded-2xl overflow-hidden border border-slate-700 bg-slate-950 max-w-xs mx-auto shadow-lg">
              <img src={renderedCardDataUrl} alt="Seu card de aniversário" className="w-full h-auto block" />
            </div>
          )}

          {renderedCardDataUrl && (
            <button
              type="button"
              onClick={handleDownloadCard}
              className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg"
            >
              <Download className="w-4 h-4" />
              <span>Baixar Meu Card (PNG)</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-6 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950/50 to-slate-900 border border-emerald-500/35 rounded-3xl p-4 sm:p-5 shadow-xl flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {client?.logoUrl ? (
              <img
                src={client.logoUrl}
                alt={client.name}
                className="w-12 h-12 rounded-2xl object-cover border border-slate-700 shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-pink-600 to-indigo-600 flex items-center justify-center text-white shrink-0">
                <Cake className="w-6 h-6" />
              </div>
            )}
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg sm:text-xl font-extrabold text-white">
                  Card de Aniversariante — {client?.name}
                </h1>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  Convite de Uso Único
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {socialMedia?.name ? `Atendimento: ${socialMedia.name} • ` : ''}
                Preencha seus dados, envie sua foto e ajuste o cartão antes de confirmar.
              </p>
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-2xl bg-rose-950/70 border border-rose-500/50 text-rose-200 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleConfirmAndSaveCard}
            className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-4"
          >
            <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-pink-400" />
              <span>Seus Dados para o Card</span>
            </h2>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Seu Nome *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Maria Clara"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Dia *</label>
                <input
                  type="number"
                  min={1}
                  max={31}
                  required
                  value={birthDay}
                  onChange={(e) => setBirthDay(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Mês *</label>
                <select
                  value={birthMonth}
                  onChange={(e) => setBirthMonth(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                >
                  {PORTUGUESE_MONTHS_SHORT.map((m, idx) => (
                    <option key={m} value={idx + 1}>
                      {idx + 1} - {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {groups.length > 0 && (
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Grupo / Moldura</label>
                <select
                  value={activeGroup?.id || ''}
                  onChange={(e) => {
                    const nextGrpId = e.target.value;
                    setGroupId(nextGrpId);
                    const nextGrp = groups.find((g) => g.id === nextGrpId);
                    if (nextGrp?.defaultMessageId) setMessageId(nextGrp.defaultMessageId);
                  }}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs font-semibold text-white focus:outline-none focus:border-emerald-500"
                >
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {messages.length > 0 && (
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Mensagem de Parabéns</label>
                <select
                  value={activeMessage?.id || ''}
                  onChange={(e) => setMessageId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs font-semibold text-white focus:outline-none focus:border-emerald-500"
                >
                  {messages.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="bg-slate-950 border border-dashed border-slate-700 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-white block">Sua Foto *</span>
                  <span className="text-[11px] text-slate-400">
                    {framingNote || 'Envie sua foto para visualizar no cartão ao lado.'}
                  </span>
                </div>
                <label className="cursor-pointer px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 shrink-0">
                  {isFraming ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  <span>{photoUrl ? 'Trocar Foto' : 'Enviar Foto'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={isFraming}
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
              </div>

              {photoUrl && (
                <div className="space-y-2 pt-2 border-t border-slate-800/80 text-[11px] text-slate-300">
                  <label className="flex items-center justify-between gap-3">
                    <span>Zoom ({Math.round(photoTransform.scale * 100)}%)</span>
                    <input
                      type="range"
                      min={0.6}
                      max={2.4}
                      step={0.02}
                      value={photoTransform.scale}
                      onChange={(e) =>
                        setPhotoTransform((prev) => ({ ...prev, scale: Number(e.target.value) }))
                      }
                      className="w-36 accent-pink-500"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-3">
                    <span>Horizontal</span>
                    <input
                      type="range"
                      min={-50}
                      max={50}
                      step={1}
                      value={photoTransform.offsetX}
                      onChange={(e) =>
                        setPhotoTransform((prev) => ({ ...prev, offsetX: Number(e.target.value) }))
                      }
                      className="w-36 accent-pink-500"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-3">
                    <span>Vertical</span>
                    <input
                      type="range"
                      min={-50}
                      max={50}
                      step={1}
                      value={photoTransform.offsetY}
                      onChange={(e) =>
                        setPhotoTransform((prev) => ({ ...prev, offsetY: Number(e.target.value) }))
                      }
                      className="w-36 accent-pink-500"
                    />
                  </label>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting || isFraming || !name.trim() || !photoUrl}
              className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-indigo-600 hover:from-emerald-500 hover:to-indigo-500 disabled:opacity-50 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg"
            >
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
              <span>{isSubmitting ? 'Salvando Card...' : 'Confirmar e Gerar Meu Card'}</span>
            </button>
          </form>

          <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="text-sm font-extrabold text-white">Prévia Interativa do Card</h3>
              <span className="text-[11px] text-slate-400">
                Clique e arraste Nome, Data ou Mensagem na imagem para ajustar.
              </span>
            </div>

            {activeBackground ? (
              <div className="flex justify-center">
                <BirthdayInteractiveCanvas
                  background={activeBackground}
                  person={previewPerson}
                  messageText={activeMessage?.text || ''}
                  elements={activeElements}
                  selectedElement={selectedElement}
                  onSelectElement={setSelectedElement}
                  onChangeElements={setElementOverrides}
                  maxWidthClassName="max-w-[440px]"
                />
              </div>
            ) : (
              <div className="p-8 text-center text-xs text-slate-400 border border-dashed border-slate-800 rounded-2xl">
                Nenhuma moldura cadastrada para este cliente ainda.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
