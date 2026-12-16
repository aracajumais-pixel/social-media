import React, { useState } from 'react';
import { 
  INITIAL_CLIENTS, INITIAL_POSTS, INITIAL_INSPIRATIONS, 
  INITIAL_RECEIPTS, MOCK_METRICS, MOCK_CHANNELS, INITIAL_SOCIAL_MEDIAS, INITIAL_SAAS_PROOF_PAYMENTS,
  DEMO_CLIENTS, DEMO_SOCIAL_MEDIAS
} from './data/mockData';
import { 
  ClientProject, PostItem, InspirationFile, BillingReceipt, 
  UserRole, PostStatus, WhatsAppNotificationPayload, SocialMediaUser, SaaSPaymentProof, SocialNetwork,
  ClientTask, TaskStatus, Comment, ApprovalRecord,
  BirthdayBackground, BirthdayGroup, BirthdayMessage, BirthdayPerson, BirthdayAuditLog, BirthdayClientAuthSession, BirthdayInvite
} from './types';

import { Header } from './components/Header';
import { Navigation, TabType } from './components/Navigation';
import { PostCard } from './components/PostCard';
import { PostDetailModal } from './components/PostDetailModal';
import { NewPostModal } from './components/NewPostModal';
import { InspirationSection } from './components/InspirationSection';
import { ReceiptGenerator } from './components/ReceiptGenerator';
import { MetricsDashboard } from './components/MetricsDashboard';
import { WhatsAppNotificationModal } from './components/WhatsAppNotificationModal';
import { StorageDriveModal } from './components/StorageDriveModal';
import { ClientSettings } from './components/ClientSettings';
import { AdminSaaSDashboard } from './components/AdminSaaSDashboard';
import { ProjectBookView } from './components/ProjectBookView';
import { MarketAnalysisView } from './components/MarketAnalysisView';
import { ApprovalPublicModal } from './components/ApprovalPublicModal';
import { ClientTasksSection } from './components/ClientTasksSection';
import { ClientDetailsCardModal } from './components/ClientDetailsCardModal';
import { BirthdaysSection } from './components/BirthdaysSection';
import { BirthdayInviteGuestView } from './components/BirthdayInviteGuestView';
import { Footer } from './components/Footer';
import { createSampleTransparentFrameDataUrl, getDefaultElementSet } from './utils/birthdayCanvas';
import { generateApprovalToken, calculateTokenExpirationDays, buildApprovalUrl, extractApprovalTokenFromLocation } from './utils/token';
import {
  auditPostCommentToSupabase, syncSocialMediaToSupabase, syncAllSocialMediasToSupabase, syncClientToSupabase, syncAllClientsToSupabase,
  syncPostToSupabase, syncAllPostsToSupabase, isSupabaseConfigured, hasSupabaseCredentials,
  fetchClientsFromSupabase, fetchPostsFromSupabase, deleteClientFromSupabase, deletePostFromSupabase,
  syncReceiptToSupabase, syncApprovalRecordToSupabase, fetchApprovalRecordsFromSupabase, getSupabaseClient,
  fetchSocialMediasFromSupabase, syncTaskToSupabase, fetchTasksFromSupabase, deleteTaskFromSupabase,
  syncInspirationToSupabase, fetchInspirationsFromSupabase, deleteInspirationFromSupabase, fetchReceiptsFromSupabase,
  resolveAuthenticatedAppRole, fetchPublicPostByTokenFromSupabase, submitPublicApprovalActionToSupabase,
  fetchPublicMuralByClientFromSupabase, submitPublicMuralTaskToSupabase,
  fetchBirthdaysFromSupabase,
  syncBirthdayBackgroundToSupabase, deleteBirthdayBackgroundFromSupabase,
  syncBirthdayGroupToSupabase, deleteBirthdayGroupFromSupabase,
  syncBirthdayMessageToSupabase, deleteBirthdayMessageFromSupabase,
  syncBirthdayPersonToSupabase, deleteBirthdayPersonFromSupabase,
  syncBirthdayAuditLogToSupabase, syncAllBirthdaysToSupabase,
  syncBirthdayInviteToSupabase, revokeBirthdayInviteInSupabase, fetchBirthdayInvitesFromSupabase,
  BirthdaySyncResult
} from './lib/supabase';
import {
  fetchSharedServerState, saveSharedServerStatePatch, logoutLocalServerAccount,
  fetchLocalPublicPost, submitLocalPublicPostAction, fetchLocalPublicMural
} from './lib/serverSync';
import { readIndexedDbArray, writeIndexedDbArray, clearIndexedDbKeys } from './utils/localMediaStore';
import { LoginGate, AuthenticatedSessionUser } from './components/LoginGate';
import { openWhatsAppDirect } from './utils/whatsappHelper';
import { getClientSocialMediaIds, isClientLinkedToSocialMedia, getClientAssignedSocialMedias } from './utils/clientLinks';

import { Plus, Filter, Clock, CheckCircle2, AlertCircle, Search, Layers, Sparkles, Building2, MessageCircle, ClipboardList, ArrowRight, Eye, Bell, ChevronRight, ClipboardCheck, Lock, Loader2 } from 'lucide-react';

const INITIAL_DEMO_TASKS: ClientTask[] = [
  {
    id: 'task-1',
    clientProjectId: 'client-1',
    title: 'Post Promocional: Festival de Cafés Especiais de Outono',
    description: 'Solicito a criação de um carrossel ou post de destaque para divulgar o novo blend de café bourbon amarelo e a promoção especial de 20% para a semana do festival. Incluir chamada para o link da bio.',
    deadline: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
    status: 'novo',
    createdAt: new Date().toISOString(),
    createdByRole: 'cliente',
    createdByName: 'Mariana Silva (Diretora)'
  }
];

const defaultEmptyClient: ClientProject = {
  id: 'novo-cliente',
  name: 'Empresa Exemplo (Cadastre seu Cliente)',
  companyName: 'Sua Empresa LTDA',
  cnpj: '00.000.000/0001-00',
  address: 'Cadastre o endereço nas configurações do cliente',
  contactName: 'Contato Principal',
  whatsappNumber: '5511999998888',
  email: 'contato@cliente.com.br',
  pricePerPost: 150.00,
  metricsAccess: 'ambos',
  googleDriveFolderUrl: '',
  activeSocialNetworks: ['instagram', 'facebook'],
  driveStorageUsedGB: 0,
  driveStorageLimitGB: 15.0
};

const getClientLinkContext = () => {
  if (typeof window === 'undefined') {
    return { isClientLinkAccess: false, urlClientId: '', urlSmId: '', urlToken: '', urlBdayInviteToken: '' };
  }
  const params = new URLSearchParams(window.location.search);
  const muralMatch = window.location.pathname.match(/^\/mural\/([^/?#]+)/i);
  const postMatch = window.location.pathname.match(/^\/p\/([^/?#]+)/i);
  const bdayInviteMatch = window.location.pathname.match(/^\/convite-aniversario\/([^/?#]+)/i);
  const urlClientId =
    (muralMatch?.[1] ? decodeURIComponent(muralMatch[1]).trim() : '') ||
    (params.get('client')?.trim() || '');
  const urlSmId = params.get('sm')?.trim() || '';
  const urlToken =
    (postMatch?.[1] ? decodeURIComponent(postMatch[1]).trim() : '') ||
    (params.get('token')?.trim() || '') ||
    (params.get('approvalToken')?.trim() || '');
  const urlBdayInviteToken =
    (bdayInviteMatch?.[1] ? decodeURIComponent(bdayInviteMatch[1]).trim() : '') ||
    (params.get('bdayInvite')?.trim() || '');
  const isClientLinkAccess = Boolean(urlClientId || urlToken);
  return { isClientLinkAccess, urlClientId, urlSmId, urlToken, urlBdayInviteToken };
};

const WORKSPACE_LOCAL_STORAGE_KEYS = [
  'social_saas_clients',
  'social_saas_social_medias',
  'social_saas_selected_client_id',
  'social_saas_user_role',
  'social_saas_posts',
  'social_saas_inspirations',
  'social_saas_receipts',
  'social_saas_fee_per_post',
  'social_saas_saas_proofs',
  'social_saas_tasks',
  'social_saas_approval_records',
  'social_saas_bday_backgrounds',
  'social_saas_bday_groups',
  'social_saas_bday_messages',
  'social_saas_bday_people',
  'social_saas_bday_audit',
  'social_saas_bday_invites',
  'social_saas_active_sm_id'
];

const BIRTHDAY_IDB_KEYS = [
  'social_saas_bday_backgrounds',
  'social_saas_bday_groups',
  'social_saas_bday_messages',
  'social_saas_bday_people',
  'social_saas_bday_audit',
  'social_saas_bday_invites'
];

function clearWorkspaceLocalStorage() {
  try {
    WORKSPACE_LOCAL_STORAGE_KEYS.forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore
  }
  void clearIndexedDbKeys(BIRTHDAY_IDB_KEYS);
}

export default function App() {
  const initialClientLink = React.useMemo(() => getClientLinkContext(), []);
  const isClientLinkAccess = initialClientLink.isClientLinkAccess;

  // Autenticação obrigatória para acesso ao painel (/) — links públicos (/p/:token e /mural/:id) têm escopo restrito
  const [authUser, setAuthUser] = useState<AuthenticatedSessionUser | null>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(() => !initialClientLink.isClientLinkAccess);
  const [isClientLinkLoading, setIsClientLinkLoading] = useState<boolean>(() => initialClientLink.isClientLinkAccess);

  // Estados iniciam sempre vazios até a confirmação do login (ou validação do link público específico)
  const [clients, setClients] = useState<ClientProject[]>([]);
  const [socialMedias, setSocialMedias] = useState<SocialMediaUser[]>([]);
  const [selectedClientId, setSelectedClientId] = useState<string>(() => initialClientLink.urlClientId || '');
  const [currentUserRole, setCurrentUserRole] = useState<UserRole>(() =>
    initialClientLink.isClientLinkAccess ? 'cliente' : 'social_media'
  );
  const [activeTab, setActiveTab] = useState<TabType>('posts');

  const [posts, setPosts] = useState<PostItem[]>([]);
  const [inspirations, setInspirations] = useState<InspirationFile[]>([]);
  const [receipts, setReceipts] = useState<BillingReceipt[]>([]);
  const [feePerPost, setFeePerPost] = useState<number>(0.50);
  const [saasProofs, setSaasProofs] = useState<SaaSPaymentProof[]>([]);
  const [tasks, setTasks] = useState<ClientTask[]>([]);
  const [convertingTask, setConvertingTask] = useState<ClientTask | null>(null);
  const [approvalRecords, setApprovalRecords] = useState<ApprovalRecord[]>([]);

  // Estado do módulo Aniversariantes
  const [birthdayBackgrounds, setBirthdayBackgrounds] = useState<BirthdayBackground[]>([]);
  const [birthdayGroups, setBirthdayGroups] = useState<BirthdayGroup[]>([]);
  const [birthdayMessages, setBirthdayMessages] = useState<BirthdayMessage[]>([]);
  const [birthdayPeople, setBirthdayPeople] = useState<BirthdayPerson[]>([]);
  const [birthdayAuditLogs, setBirthdayAuditLogs] = useState<BirthdayAuditLog[]>([]);
  const [birthdayInvites, setBirthdayInvites] = useState<BirthdayInvite[]>([]);
  const [birthdayClientSessions, setBirthdayClientSessions] = useState<Record<string, BirthdayClientAuthSession>>(() => {
    try {
      const saved = sessionStorage.getItem('social_saas_bday_client_sessions');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const isRemoteHydratedRef = React.useRef(false);
  const [isRemoteHydrated, setIsRemoteHydrated] = useState(false);
  const autoCreatedSmForUserRef = React.useRef<string | null>(null);
  const cleanedAutoSeededClientsRef = React.useRef<Set<string>>(new Set());
  const lastLocalBirthdayMutationRef = React.useRef<number>(0);
  const lastFocusReloadRef = React.useRef<number>(0);
  const hasLoadedClientLinkOnceRef = React.useRef<boolean>(false);
  const authUserRef = React.useRef<AuthenticatedSessionUser | null>(authUser);
  authUserRef.current = authUser;
  const [tasksTableMissingInSupabase, setTasksTableMissingInSupabase] = useState(false);
  const [birthdayDbStatus, setBirthdayDbStatus] = useState<{
    checked: boolean;
    missingTables: string[];
    lastError: string | null;
    isSyncing: boolean;
  }>({
    checked: false,
    missingTables: [],
    lastError: null,
    isSyncing: false
  });
  const [isManualSyncing, setIsManualSyncing] = useState(false);

  const serverAuthToken = authUser?.serverToken || null;

  const hydrateFromLocalCacheIfAny = React.useCallback((role: UserRole) => {
    try {
      const readArr = <T,>(key: string): T[] => {
        const raw = localStorage.getItem(key);
        const parsed = raw ? JSON.parse(raw) : null;
        return Array.isArray(parsed) ? parsed : [];
      };
      const c = readArr<ClientProject>('social_saas_clients');
      const sm = readArr<SocialMediaUser>('social_saas_social_medias');
      const p = readArr<PostItem>('social_saas_posts');
      if (c.length > 0) setClients(c);
      if (sm.length > 0) setSocialMedias(sm);
      if (p.length > 0) setPosts(p);
      setInspirations(readArr<InspirationFile>('social_saas_inspirations'));
      if (role !== 'cliente') {
        setReceipts(readArr<BillingReceipt>('social_saas_receipts'));
        setApprovalRecords(readArr<ApprovalRecord>('social_saas_approval_records'));
        setSaasProofs(readArr<SaaSPaymentProof>('social_saas_saas_proofs'));
      }
      setTasks(readArr<ClientTask>('social_saas_tasks'));
      const lsBg = readArr<BirthdayBackground>('social_saas_bday_backgrounds');
      const lsGrp = readArr<BirthdayGroup>('social_saas_bday_groups');
      const lsMsg = readArr<BirthdayMessage>('social_saas_bday_messages');
      const lsPpl = readArr<BirthdayPerson>('social_saas_bday_people');
      const lsAudit = readArr<BirthdayAuditLog>('social_saas_bday_audit');
      const lsInvites = readArr<BirthdayInvite>('social_saas_bday_invites');
      if (lsBg.length > 0) setBirthdayBackgrounds(lsBg);
      if (lsGrp.length > 0) setBirthdayGroups(lsGrp);
      if (lsMsg.length > 0) setBirthdayMessages(lsMsg);
      if (lsPpl.length > 0) setBirthdayPeople(lsPpl);
      if (lsAudit.length > 0) setBirthdayAuditLogs(lsAudit);
      if (lsInvites.length > 0) setBirthdayInvites(lsInvites);

      // Também hidrata do IndexedDB (suporta fotos em alta resolução além do limite de 5MB do localStorage)
      Promise.all([
        readIndexedDbArray<BirthdayBackground>('social_saas_bday_backgrounds'),
        readIndexedDbArray<BirthdayGroup>('social_saas_bday_groups'),
        readIndexedDbArray<BirthdayMessage>('social_saas_bday_messages'),
        readIndexedDbArray<BirthdayPerson>('social_saas_bday_people'),
        readIndexedDbArray<BirthdayAuditLog>('social_saas_bday_audit'),
        readIndexedDbArray<BirthdayInvite>('social_saas_bday_invites')
      ]).then(([idbBg, idbGrp, idbMsg, idbPpl, idbAudit, idbInvites]) => {
        if (isRemoteHydratedRef.current) return;
        if (idbBg && idbBg.length > 0) setBirthdayBackgrounds(idbBg);
        if (idbGrp && idbGrp.length > 0) setBirthdayGroups(idbGrp);
        if (idbMsg && idbMsg.length > 0) setBirthdayMessages(idbMsg);
        if (idbPpl && idbPpl.length > 0) setBirthdayPeople(idbPpl);
        if (idbAudit && idbAudit.length > 0) setBirthdayAuditLogs(idbAudit);
        if (idbInvites && idbInvites.length > 0) setBirthdayInvites(idbInvites);
      }).catch(() => {});

      const savedFee = localStorage.getItem('social_saas_fee_per_post');
      if (savedFee) setFeePerPost(Number(savedFee) || 0.50);
      const savedCid = localStorage.getItem('social_saas_selected_client_id');
      if (savedCid) setSelectedClientId(savedCid);
    } catch {
      // ignore
    }
  }, []);

  // Verifica sessão existente no Supabase Auth ao abrir a rota raiz (/)
  React.useEffect(() => {
    if (isClientLinkAccess || initialClientLink.urlBdayInviteToken) {
      setAuthChecking(false);
      return;
    }

    if (!hasSupabaseCredentials()) {
      setAuthChecking(false);
      return;
    }

    const sb = getSupabaseClient();
    if (!sb) {
      setAuthChecking(false);
      return;
    }

    const cleanAuthCallbackUrl = () => {
      if (typeof window === 'undefined') return;
      const hasAuthHash = window.location.hash.includes('access_token=') || window.location.hash.includes('type=signup') || window.location.hash.includes('type=recovery');
      const hasAuthCode = new URLSearchParams(window.location.search).has('code');
      if (hasAuthHash || hasAuthCode) {
        const params = new URLSearchParams(window.location.search);
        params.delete('code');
        const qs = params.toString();
        window.history.replaceState({}, document.title, `${window.location.pathname}${qs ? `?${qs}` : ''}`);
      }
    };

    let mounted = true;
    (async () => {
      try {
        const { data } = await sb.auth.getSession();
        const sessionUser = data?.session?.user;
        if (!mounted) return;
        if (sessionUser) {
          cleanAuthCallbackUrl();
          const resolved = await resolveAuthenticatedAppRole({
            id: sessionUser.id,
            email: sessionUser.email,
            user_metadata: sessionUser.user_metadata
          });
          if (!mounted) return;
          const logged: AuthenticatedSessionUser = {
            id: sessionUser.id,
            email: sessionUser.email || '',
            name: resolved.fullName,
            role: resolved.role,
            provider: 'supabase'
          };
          setAuthUser(logged);
          setCurrentUserRole(resolved.role);
          hydrateFromLocalCacheIfAny(resolved.role);
        } else {
          setAuthUser(null);
        }
      } catch {
        if (mounted) setAuthUser(null);
      } finally {
        if (mounted) setAuthChecking(false);
      }
    })();

    const { data: sub } = sb.auth.onAuthStateChange(async (event, session) => {
      if (event === 'SIGNED_OUT') {
        isRemoteHydratedRef.current = false;
        setIsRemoteHydrated(false);
        autoCreatedSmForUserRef.current = null;
        setAuthUser(null);
        setClients([]);
        setSocialMedias([]);
        setPosts([]);
        setTasks([]);
        setInspirations([]);
        setReceipts([]);
        setApprovalRecords([]);
        setBirthdayBackgrounds([]);
        setBirthdayGroups([]);
        setBirthdayMessages([]);
        setBirthdayPeople([]);
        setBirthdayAuditLogs([]);
        setBirthdayInvites([]);
      } else if (event === 'SIGNED_IN' && session?.user && mounted) {
        cleanAuthCallbackUrl();
        const sessionUser = session.user;
        // Ignora eventos SIGNED_IN repetidos de refresh/focus quando o mesmo usuário já está logado
        if (authUserRef.current?.id === sessionUser.id) {
          return;
        }
        try {
          const resolved = await resolveAuthenticatedAppRole({
            id: sessionUser.id,
            email: sessionUser.email,
            user_metadata: sessionUser.user_metadata
          });
          if (!mounted) return;
          setAuthUser((prev) => {
            if (prev?.id === sessionUser.id) return prev;
            return {
              id: sessionUser.id,
              email: sessionUser.email || '',
              name: resolved.fullName,
              role: resolved.role,
              provider: 'supabase'
            };
          });
          setCurrentUserRole(resolved.role);
          hydrateFromLocalCacheIfAny(resolved.role);
        } catch {
          // ignore
        }
      }
    });

    return () => {
      mounted = false;
      sub?.subscription?.unsubscribe();
    };
  }, [isClientLinkAccess, hydrateFromLocalCacheIfAny]);

  const handleAuthenticatedSuccess = React.useCallback((user: AuthenticatedSessionUser) => {
    isRemoteHydratedRef.current = false;
    setIsRemoteHydrated(false);
    autoCreatedSmForUserRef.current = null;
    setAuthUser(user);
    setCurrentUserRole(user.role);
    setActiveTab('posts');
    hydrateFromLocalCacheIfAny(user.role);
  }, [hydrateFromLocalCacheIfAny]);

  const handleLogout = React.useCallback(async () => {
    isRemoteHydratedRef.current = false;
    setIsRemoteHydrated(false);
    autoCreatedSmForUserRef.current = null;
    if (authUser?.provider === 'supabase') {
      const sb = getSupabaseClient();
      if (sb) {
        try { await sb.auth.signOut(); } catch {}
      }
    } else if (authUser?.serverToken) {
      await logoutLocalServerAccount(authUser.serverToken);
    }
    clearWorkspaceLocalStorage();
    setAuthUser(null);
    setClients([]);
    setSocialMedias([]);
    setPosts([]);
    setInspirations([]);
    setReceipts([]);
    setTasks([]);
    setApprovalRecords([]);
    setBirthdayBackgrounds([]);
    setBirthdayGroups([]);
    setBirthdayMessages([]);
    setBirthdayPeople([]);
    setBirthdayAuditLogs([]);
    setBirthdayInvites([]);
    setSelectedClientId('');
    setActiveSocialMediaId('');
    setActiveTab('posts');
  }, [authUser]);

  // Carrega dados remotos SOMENTE se autenticado OU se for um link público delimitado (/p/:token ou /mural/:id)
  const loadRemoteData = React.useCallback(async () => {
    if (initialClientLink.urlBdayInviteToken || (!isClientLinkAccess && !authUser)) {
      return;
    }

    // Caso 1: Link público de cliente (/p/:token ou /mural/:clientId) — busca estritamente delimitada ao item/cliente do link
    if (isClientLinkAccess) {
      if (!hasLoadedClientLinkOnceRef.current) {
        setIsClientLinkLoading(true);
      }
      try {
        const sbReady = hasSupabaseCredentials();
        if (initialClientLink.urlToken) {
          let res = sbReady
            ? await fetchPublicPostByTokenFromSupabase(initialClientLink.urlToken)
            : { post: null, client: null, socialMedia: null };
          if (!res.post) {
            const localRes = await fetchLocalPublicPost(initialClientLink.urlToken);
            if (localRes?.post) res = localRes;
          }
          if (res.post) {
            setPosts([res.post]);
            setPublicApprovalPost(res.post);
            if (res.client) {
              setClients([res.client]);
              setSelectedClientId(res.client.id);
            } else if (res.post.clientProjectId) {
              setSelectedClientId(res.post.clientProjectId);
            }
            if (res.socialMedia) {
              setSocialMedias([res.socialMedia]);
              setActiveSocialMediaId(res.socialMedia.id);
            }
          }
        } else if (initialClientLink.urlClientId) {
          let muralRes = sbReady
            ? await fetchPublicMuralByClientFromSupabase(initialClientLink.urlClientId, initialClientLink.urlSmId)
            : { client: null, socialMedia: null, posts: [], tasks: [], inspirations: [] };
          if (!muralRes.client) {
            const localMural = await fetchLocalPublicMural(initialClientLink.urlClientId, initialClientLink.urlSmId);
            if (localMural?.client) muralRes = localMural;
          }
          if (muralRes.client) {
            setClients([muralRes.client]);
            setSelectedClientId(muralRes.client.id);
            setPosts(muralRes.posts);
            setTasks(muralRes.tasks);
            setInspirations(muralRes.inspirations);
            if (muralRes.socialMedia) {
              setSocialMedias([muralRes.socialMedia]);
              setActiveSocialMediaId(muralRes.socialMedia.id);
            }
          }

          if (Date.now() - lastLocalBirthdayMutationRef.current >= 10000) {
            const [idbBg, idbGrp, idbMsg, idbPpl, idbAudit] = await Promise.all([
              readIndexedDbArray<BirthdayBackground>('social_saas_bday_backgrounds'),
              readIndexedDbArray<BirthdayGroup>('social_saas_bday_groups'),
              readIndexedDbArray<BirthdayMessage>('social_saas_bday_messages'),
              readIndexedDbArray<BirthdayPerson>('social_saas_bday_people'),
              readIndexedDbArray<BirthdayAuditLog>('social_saas_bday_audit')
            ]);
            if (idbBg && idbBg.length > 0) setBirthdayBackgrounds(idbBg);
            if (idbGrp && idbGrp.length > 0) setBirthdayGroups(idbGrp);
            if (idbMsg && idbMsg.length > 0) setBirthdayMessages(idbMsg);
            if (idbPpl && idbPpl.length > 0) setBirthdayPeople(idbPpl);
            if (idbAudit && idbAudit.length > 0) setBirthdayAuditLogs(idbAudit);
          }
        }
      } catch (err) {
        console.warn('Erro ao carregar link público delimitado:', err);
      } finally {
        hasLoadedClientLinkOnceRef.current = true;
        isRemoteHydratedRef.current = true;
        setIsRemoteHydrated(true);
        setIsClientLinkLoading(false);
      }
      return;
    }

    // Caso 2: Usuário autenticado no painel (/)
    setIsManualSyncing(true);
    try {
      const sbReady = hasSupabaseCredentials();
      const [
        serverState,
        fetchedClients,
        fetchedPosts,
        fetchedSocialMedias,
        fetchedTasksRes,
        fetchedApprovals,
        fetchedInspirations,
        fetchedReceipts,
        fetchedBirthdays,
        fetchedBirthdayInvites,
        idbBdayBg,
        idbBdayGrp,
        idbBdayMsg,
        idbBdayPpl,
        idbBdayAudit,
        idbBdayInvites
      ] = await Promise.all([
        fetchSharedServerState(serverAuthToken),
        sbReady ? fetchClientsFromSupabase() : Promise.resolve(null),
        sbReady ? fetchPostsFromSupabase() : Promise.resolve(null),
        sbReady ? fetchSocialMediasFromSupabase() : Promise.resolve(null),
        sbReady ? fetchTasksFromSupabase() : Promise.resolve({ tasks: null, missingTable: false }),
        sbReady ? fetchApprovalRecordsFromSupabase() : Promise.resolve(null),
        sbReady ? fetchInspirationsFromSupabase() : Promise.resolve(null),
        sbReady ? fetchReceiptsFromSupabase() : Promise.resolve(null),
        sbReady
          ? fetchBirthdaysFromSupabase()
          : Promise.resolve({
              backgrounds: null,
              groups: null,
              messages: null,
              people: null,
              auditLogs: null,
              missingTables: [] as string[],
              errors: [] as string[]
            }),
        sbReady ? fetchBirthdayInvitesFromSupabase() : Promise.resolve({ invites: null, missingTable: false }),
        readIndexedDbArray<BirthdayBackground>('social_saas_bday_backgrounds'),
        readIndexedDbArray<BirthdayGroup>('social_saas_bday_groups'),
        readIndexedDbArray<BirthdayMessage>('social_saas_bday_messages'),
        readIndexedDbArray<BirthdayPerson>('social_saas_bday_people'),
        readIndexedDbArray<BirthdayAuditLog>('social_saas_bday_audit'),
        readIndexedDbArray<BirthdayInvite>('social_saas_bday_invites')
      ]);

      if (fetchedTasksRes?.missingTable) {
        setTasksTableMissingInSupabase(true);
      } else if (sbReady && fetchedTasksRes?.tasks !== null) {
        setTasksTableMissingInSupabase(false);
      }

      if (fetchedClients && fetchedClients.length > 0) {
        const serverById = new Map((serverState?.clients || []).map(c => [c.id, c]));
        const mergedClients = fetchedClients.map(fc => {
          const sc = serverById.get(fc.id);
          if (!sc) return fc;
          const mergedSmIds = Array.from(new Set([...getClientSocialMediaIds(fc), ...getClientSocialMediaIds(sc)]));
          return {
            ...sc,
            ...fc,
            assignedSocialMediaId: fc.assignedSocialMediaId || sc.assignedSocialMediaId || mergedSmIds[0],
            assignedSocialMediaIds: mergedSmIds,
            createdBySocialMediaId: fc.createdBySocialMediaId || sc.createdBySocialMediaId,
            activeSocialNetworks: (sc.activeSocialNetworks && sc.activeSocialNetworks.length > 0)
              ? sc.activeSocialNetworks
              : fc.activeSocialNetworks,
            logoUrl: fc.logoUrl || sc.logoUrl || '',
            googleDriveFolderUrl: fc.googleDriveFolderUrl || sc.googleDriveFolderUrl || ''
          };
        });
        setClients(mergedClients);
      } else if (serverState?.clients && serverState.clients.length > 0) {
        setClients(serverState.clients);
      } else if (fetchedClients !== null && fetchedClients.length > 0) {
        setClients(fetchedClients);
      }

      if (fetchedSocialMedias && fetchedSocialMedias.length > 0) {
        const serverSmById = new Map((serverState?.socialMedias || []).map(sm => [sm.id, sm]));
        const mergedSms = fetchedSocialMedias.map(fsm => {
          const ssm = serverSmById.get(fsm.id);
          if (!ssm) return fsm;
          const mergedClientIds = Array.from(
            new Set([...(fsm.assignedClientIds || []), ...(ssm.assignedClientIds || [])])
          );
          return {
            ...ssm,
            ...fsm,
            assignedClientIds: mergedClientIds,
            signatureUrl: fsm.signatureUrl || ssm.signatureUrl,
            bankInfo: fsm.bankInfo || ssm.bankInfo
          };
        });
        const existingSmIds = new Set(mergedSms.map(sm => sm.id));
        const extraServerSms = (serverState?.socialMedias || []).filter(ssm => !existingSmIds.has(ssm.id));
        setSocialMedias([...mergedSms, ...extraServerSms]);
      } else if (serverState?.socialMedias && serverState.socialMedias.length > 0) {
        setSocialMedias(serverState.socialMedias);
      } else if (fetchedSocialMedias !== null && fetchedSocialMedias.length > 0) {
        setSocialMedias(fetchedSocialMedias);
      }

      if (fetchedPosts && fetchedPosts.length > 0) {
        setPosts(fetchedPosts);
      } else if (serverState?.posts && serverState.posts.length > 0) {
        setPosts(serverState.posts);
      }

      // Tarefas: prioriza tabela client_tasks do Supabase; se ausente/vazia e servidor tiver, usa servidor
      if (fetchedTasksRes?.tasks && !fetchedTasksRes.missingTable) {
        if (fetchedTasksRes.tasks.length > 0) {
          setTasks(fetchedTasksRes.tasks);
        } else if (serverState?.tasks && serverState.tasks.length > 0) {
          setTasks(serverState.tasks);
        }
      } else if (serverState?.tasks && Array.isArray(serverState.tasks)) {
        setTasks(serverState.tasks);
      }

      if (fetchedApprovals && fetchedApprovals.length > 0) {
        setApprovalRecords(prev => {
          const byPostId = new Map<string, ApprovalRecord>();
          prev.forEach(r => byPostId.set(r.postId, r));
          fetchedApprovals.forEach(r => byPostId.set(r.postId, r));
          return Array.from(byPostId.values());
        });
      } else if (serverState?.approvalRecords && serverState.approvalRecords.length > 0) {
        setApprovalRecords(serverState.approvalRecords);
      }

      if (fetchedInspirations && fetchedInspirations.length > 0) {
        setInspirations(fetchedInspirations);
      } else if (serverState?.inspirations && serverState.inspirations.length > 0) {
        setInspirations(serverState.inspirations);
      }

      if (fetchedReceipts && fetchedReceipts.length > 0) {
        setReceipts(fetchedReceipts);
      } else if (serverState?.receipts && serverState.receipts.length > 0) {
        setReceipts(serverState.receipts);
      }

      if (sbReady && fetchedBirthdays) {
        setBirthdayDbStatus(prev => ({
          ...prev,
          checked: true,
          missingTables: [
            ...(fetchedBirthdays.missingTables || []),
            ...(fetchedBirthdayInvites?.missingTable ? ['birthday_invites'] : [])
          ],
          lastError: fetchedBirthdays.errors && fetchedBirthdays.errors.length > 0 ? fetchedBirthdays.errors[0] : null,
          isSyncing: false
        }));
      }

      // Evita sobrescrever fotos recém-enviadas durante um refetch disparado ao fechar o seletor de arquivos (window focus)
      const isRecentBirthdayEdit =
        isRemoteHydratedRef.current && Date.now() - lastLocalBirthdayMutationRef.current < 8000;

      if (!isRecentBirthdayEdit) {
        const mergeById = <T extends { id: string }>(
          sbArr: T[] | null | undefined,
          srvArr: T[] | undefined,
          idbArr: T[] | null | undefined
        ): T[] | null => {
          const map = new Map<string, T>();
          // Prioridade: Supabase > Servidor local > IndexedDB, preservando registros ainda não gravados no banco
          if (idbArr) idbArr.forEach(item => { if (item?.id) map.set(item.id, item); });
          if (srvArr) srvArr.forEach(item => { if (item?.id) map.set(item.id, item); });
          if (sbArr) sbArr.forEach(item => { if (item?.id) map.set(item.id, item); });
          return map.size > 0 ? Array.from(map.values()) : (sbArr ? [] : null);
        };

        const resolvedBg = mergeById(
          fetchedBirthdays?.backgrounds,
          serverState?.birthdayBackgrounds,
          idbBdayBg
        );
        if (resolvedBg) setBirthdayBackgrounds(resolvedBg);

        const resolvedGrp = mergeById(
          fetchedBirthdays?.groups,
          serverState?.birthdayGroups,
          idbBdayGrp
        );
        if (resolvedGrp) setBirthdayGroups(resolvedGrp);

        const resolvedMsg = mergeById(
          fetchedBirthdays?.messages,
          serverState?.birthdayMessages,
          idbBdayMsg
        );
        if (resolvedMsg) setBirthdayMessages(resolvedMsg);

        const resolvedPpl = mergeById(
          fetchedBirthdays?.people,
          serverState?.birthdayPeople,
          idbBdayPpl
        );
        if (resolvedPpl) setBirthdayPeople(resolvedPpl);

        const resolvedAudit = mergeById(
          fetchedBirthdays?.auditLogs,
          serverState?.birthdayAuditLogs,
          idbBdayAudit
        );
        if (resolvedAudit) setBirthdayAuditLogs(resolvedAudit);

        const resolvedInvites = mergeById(
          fetchedBirthdayInvites?.invites,
          serverState?.birthdayInvites,
          idbBdayInvites
        );
        if (resolvedInvites) setBirthdayInvites(resolvedInvites);

        // Reenvia automaticamente ao Supabase registros locais que ainda não existem no banco
        if (
          sbReady &&
          fetchedBirthdays &&
          (fetchedBirthdays.missingTables?.length || 0) === 0 &&
          (fetchedBirthdays.errors?.length || 0) === 0
        ) {
          const sbBgIds = new Set((fetchedBirthdays.backgrounds || []).map(b => b.id));
          const sbGrpIds = new Set((fetchedBirthdays.groups || []).map(g => g.id));
          const sbMsgIds = new Set((fetchedBirthdays.messages || []).map(m => m.id));
          const sbPplIds = new Set((fetchedBirthdays.people || []).map(p => p.id));

          const pendingBg = (resolvedBg || []).filter(b => !sbBgIds.has(b.id));
          const pendingGrp = (resolvedGrp || []).filter(g => !sbGrpIds.has(g.id));
          const pendingMsg = (resolvedMsg || []).filter(m => !sbMsgIds.has(m.id));
          const pendingPpl = (resolvedPpl || []).filter(p => !sbPplIds.has(p.id));

          if (pendingBg.length > 0 || pendingGrp.length > 0 || pendingMsg.length > 0 || pendingPpl.length > 0) {
            void syncAllBirthdaysToSupabase({
              backgrounds: pendingBg,
              groups: pendingGrp,
              messages: pendingMsg,
              people: pendingPpl
            });
          }
        }
      }
    } catch (err) {
      console.warn('Erro ao carregar dados remotos na inicialização:', err);
    } finally {
      isRemoteHydratedRef.current = true;
      setIsRemoteHydrated(true);
      setIsManualSyncing(false);
    }
  }, [isClientLinkAccess, authUser, serverAuthToken, initialClientLink.urlToken, initialClientLink.urlClientId, initialClientLink.urlSmId]);

  React.useEffect(() => {
    if (!isClientLinkAccess && !authUser) return;
    lastFocusReloadRef.current = Date.now();
    loadRemoteData();
    const handleFocus = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      // Evita refetch imediato ao fechar seletor de arquivos (upload de foto) ou em sequência rápida
      if (now - lastLocalBirthdayMutationRef.current < 15000) return;
      if (now - lastFocusReloadRef.current < 15000) return;
      lastFocusReloadRef.current = now;
      loadRemoteData();
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [loadRemoteData, isClientLinkAccess, authUser]);

  // Auto-save state to localStorage + Servidor compartilhado (/api/sync-state) + Supabase (somente quando autenticado e após hidratação inicial)
  React.useEffect(() => {
    if (!authUser || !isRemoteHydratedRef.current) return;
    try { localStorage.setItem('social_saas_clients', JSON.stringify(clients)); } catch {}
    if (hasSupabaseCredentials()) {
      syncAllClientsToSupabase(clients);
    }
    saveSharedServerStatePatch({ clients }, serverAuthToken);
  }, [clients, authUser, serverAuthToken]);

  React.useEffect(() => {
    if (!authUser || !isRemoteHydratedRef.current) return;
    try { localStorage.setItem('social_saas_social_medias', JSON.stringify(socialMedias)); } catch {}
    if (hasSupabaseCredentials()) {
      syncAllSocialMediasToSupabase(socialMedias);
    }
    saveSharedServerStatePatch({ socialMedias }, serverAuthToken);
  }, [socialMedias, authUser, serverAuthToken]);

  React.useEffect(() => {
    if (authUser && !isClientLinkAccess && selectedClientId) {
      try { localStorage.setItem('social_saas_selected_client_id', selectedClientId); } catch {}
    }
  }, [selectedClientId, isClientLinkAccess, authUser]);

  React.useEffect(() => {
    if (isClientLinkAccess && currentUserRole !== 'cliente') {
      setCurrentUserRole('cliente');
      return;
    }
    if (authUser && authUser.role !== 'gestor' && currentUserRole !== authUser.role) {
      setCurrentUserRole(authUser.role);
      return;
    }
    if (!isClientLinkAccess && authUser) {
      try { localStorage.setItem('social_saas_user_role', currentUserRole); } catch {}
    }
    if (currentUserRole !== 'gestor' && (activeTab === 'book' || activeTab === 'market' || activeTab === 'admin')) {
      setActiveTab('posts');
    }
    if (currentUserRole === 'cliente' && (activeTab === 'metrics' || activeTab === 'billing' || activeTab === 'settings')) {
      setActiveTab('posts');
    }
  }, [currentUserRole, activeTab, isClientLinkAccess, authUser]);

  React.useEffect(() => {
    if (!authUser || !isRemoteHydratedRef.current) return;
    try { localStorage.setItem('social_saas_posts', JSON.stringify(posts)); } catch {}
    if (hasSupabaseCredentials()) {
      syncAllPostsToSupabase(posts);
    }
    saveSharedServerStatePatch({ posts }, serverAuthToken);
  }, [posts, authUser, serverAuthToken]);

  React.useEffect(() => {
    if (!authUser || !isRemoteHydratedRef.current) return;
    try { localStorage.setItem('social_saas_inspirations', JSON.stringify(inspirations)); } catch {}
    saveSharedServerStatePatch({ inspirations }, serverAuthToken);
  }, [inspirations, authUser, serverAuthToken]);

  React.useEffect(() => {
    if (!authUser || !isRemoteHydratedRef.current) return;
    try { localStorage.setItem('social_saas_receipts', JSON.stringify(receipts)); } catch {}
    saveSharedServerStatePatch({ receipts }, serverAuthToken);
  }, [receipts, authUser, serverAuthToken]);

  React.useEffect(() => {
    if (!authUser) return;
    try { localStorage.setItem('social_saas_fee_per_post', String(feePerPost)); } catch {}
  }, [feePerPost, authUser]);

  React.useEffect(() => {
    if (!authUser) return;
    try { localStorage.setItem('social_saas_saas_proofs', JSON.stringify(saasProofs)); } catch {}
  }, [saasProofs, authUser]);

  React.useEffect(() => {
    if (!authUser || !isRemoteHydratedRef.current) return;
    try { localStorage.setItem('social_saas_tasks', JSON.stringify(tasks)); } catch {}
    saveSharedServerStatePatch({ tasks }, serverAuthToken);
  }, [tasks, authUser, serverAuthToken]);

  React.useEffect(() => {
    if (!authUser || !isRemoteHydratedRef.current) return;
    try { localStorage.setItem('social_saas_approval_records', JSON.stringify(approvalRecords)); } catch {}
    saveSharedServerStatePatch({ approvalRecords }, serverAuthToken);
  }, [approvalRecords, authUser, serverAuthToken]);

  React.useEffect(() => {
    if ((!authUser && !isClientLinkAccess) || !isRemoteHydratedRef.current) return;
    void writeIndexedDbArray('social_saas_bday_backgrounds', birthdayBackgrounds);
    try { localStorage.setItem('social_saas_bday_backgrounds', JSON.stringify(birthdayBackgrounds)); } catch {}
    if (authUser) saveSharedServerStatePatch({ birthdayBackgrounds }, serverAuthToken);
  }, [birthdayBackgrounds, authUser, isClientLinkAccess, serverAuthToken]);

  React.useEffect(() => {
    if ((!authUser && !isClientLinkAccess) || !isRemoteHydratedRef.current) return;
    void writeIndexedDbArray('social_saas_bday_groups', birthdayGroups);
    try { localStorage.setItem('social_saas_bday_groups', JSON.stringify(birthdayGroups)); } catch {}
    if (authUser) saveSharedServerStatePatch({ birthdayGroups }, serverAuthToken);
  }, [birthdayGroups, authUser, isClientLinkAccess, serverAuthToken]);

  React.useEffect(() => {
    if ((!authUser && !isClientLinkAccess) || !isRemoteHydratedRef.current) return;
    void writeIndexedDbArray('social_saas_bday_messages', birthdayMessages);
    try { localStorage.setItem('social_saas_bday_messages', JSON.stringify(birthdayMessages)); } catch {}
    if (authUser) saveSharedServerStatePatch({ birthdayMessages }, serverAuthToken);
  }, [birthdayMessages, authUser, isClientLinkAccess, serverAuthToken]);

  React.useEffect(() => {
    if ((!authUser && !isClientLinkAccess) || !isRemoteHydratedRef.current) return;
    void writeIndexedDbArray('social_saas_bday_people', birthdayPeople);
    try { localStorage.setItem('social_saas_bday_people', JSON.stringify(birthdayPeople)); } catch {}
    if (authUser) saveSharedServerStatePatch({ birthdayPeople }, serverAuthToken);
  }, [birthdayPeople, authUser, isClientLinkAccess, serverAuthToken]);

  React.useEffect(() => {
    if ((!authUser && !isClientLinkAccess) || !isRemoteHydratedRef.current) return;
    void writeIndexedDbArray('social_saas_bday_audit', birthdayAuditLogs);
    try { localStorage.setItem('social_saas_bday_audit', JSON.stringify(birthdayAuditLogs)); } catch {}
    if (authUser) saveSharedServerStatePatch({ birthdayAuditLogs }, serverAuthToken);
  }, [birthdayAuditLogs, authUser, isClientLinkAccess, serverAuthToken]);

  React.useEffect(() => {
    if ((!authUser && !isClientLinkAccess) || !isRemoteHydratedRef.current) return;
    void writeIndexedDbArray('social_saas_bday_invites', birthdayInvites);
    try { localStorage.setItem('social_saas_bday_invites', JSON.stringify(birthdayInvites)); } catch {}
    if (authUser) saveSharedServerStatePatch({ birthdayInvites }, serverAuthToken);
  }, [birthdayInvites, authUser, isClientLinkAccess, serverAuthToken]);

  React.useEffect(() => {
    try { sessionStorage.setItem('social_saas_bday_client_sessions', JSON.stringify(birthdayClientSessions)); } catch {}
  }, [birthdayClientSessions]);

  // (Inicialização de modelo padrão de Aniversariantes movida para após definição de scopedClientId)

  // Reconcilia posts já aprovados para garantir que tenham Registro Oficial de Aprovação para faturamento
  React.useEffect(() => {
    const approvedPosts = posts.filter(p => p.status === 'aprovado');
    if (approvedPosts.length === 0) return;

    setApprovalRecords(prev => {
      const existingPostIds = new Set(prev.map(r => r.postId));
      const missing = approvedPosts.filter(p => !existingPostIds.has(p.id));
      if (missing.length === 0) return prev;

      const newRecords: ApprovalRecord[] = missing.map(p => {
        const clientObj = clients.find(c => c.id === p.clientProjectId);
        const smObj = socialMedias.find(sm => sm.id === (p.socialMediaAuthorId || clientObj?.assignedSocialMediaId));
        const approvalComment = [...(p.comments || [])].reverse().find(c => c.text?.toLowerCase().includes('aprovad'));
        const rate = smObj?.customFeePerPost !== undefined ? smObj.customFeePerPost : feePerPost;

        return {
          id: `appr-${p.id}`,
          postId: p.id,
          postTitle: p.title,
          clientProjectId: p.clientProjectId,
          clientName: clientObj?.name || 'Cliente',
          socialMediaId: smObj?.id || p.socialMediaAuthorId,
          socialMediaName: smObj?.name || 'Social Media',
          approvedAt: p.approvedAt || p.updatedAt || p.createdAt || new Date().toISOString(),
          approvedByRole: approvalComment?.authorRole || 'cliente',
          approvedByName: p.approvedBy || approvalComment?.authorName || `${clientObj?.contactName || 'Cliente'} (Cliente)`,
          approvedByPhone: approvalComment?.authorPhone || clientObj?.whatsappNumber,
          approvedByEmail: approvalComment?.authorEmail || clientObj?.email,
          pricePerPostSnapshot: clientObj?.pricePerPost ?? 150,
          feePerPostSnapshot: rate,
          billingStatus: 'computado'
        };
      });

      return [...newRecords, ...prev];
    });
  }, [posts, clients, socialMedias, feePerPost]);

  const handleAddSaasProof = (newProof: Omit<SaaSPaymentProof, 'id' | 'submittedAt' | 'status'>) => {
    const proofItem: SaaSPaymentProof = {
      ...newProof,
      id: `proof-${Date.now()}`,
      submittedAt: new Date().toISOString(),
      status: 'pendente'
    };
    setSaasProofs(prev => [proofItem, ...prev]);
  };

  const handleUpdateSaasProofStatus = (proofId: string, status: 'aprovado' | 'rejeitado') => {
    setSaasProofs(prev => prev.map(p => p.id === proofId ? { ...p, status } : p));
  };

  // Filters
  const [statusFilter, setStatusFilter] = useState<'todos' | PostStatus>('todos');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [selectedPostForDetails, setSelectedPostForDetails] = useState<PostItem | null>(null);
  const [publicApprovalPost, setPublicApprovalPost] = useState<PostItem | null>(null);
  const [isNewPostModalOpen, setIsNewPostModalOpen] = useState(false);
  const [isWhatsAppModalOpen, setIsWhatsAppModalOpen] = useState(false);
  const [isDriveModalOpen, setIsDriveModalOpen] = useState(false);
  const [isClientCardOpen, setIsClientCardOpen] = useState(false);
  const [notificationHistory, setNotificationHistory] = useState<WhatsAppNotificationPayload[]>([]);

  // Detect /mural/:clientId, /p/:token, ?client=..., ?sm=..., ?token=... in URL and lock to 'cliente' role
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const { isClientLinkAccess: linkAccess, urlClientId, urlSmId, urlToken } = getClientLinkContext();
    const token = urlToken || extractApprovalTokenFromLocation() || '';

    if (linkAccess) {
      setCurrentUserRole('cliente');
    }

    if (urlClientId) {
      setSelectedClientId(urlClientId);
      const matched = clients.find(c => c.id === urlClientId);
      if (urlSmId) {
        setActiveSocialMediaId(urlSmId);
      } else if (matched?.assignedSocialMediaId) {
        setActiveSocialMediaId(matched.assignedSocialMediaId);
      }
    }

    if (token && posts.length > 0) {
      const matched = posts.find(p => p.approvalToken === token);
      if (matched) {
        setPublicApprovalPost(matched);
        if (matched.clientProjectId) {
          setSelectedClientId(matched.clientProjectId);
        }
        setCurrentUserRole('cliente');
        if (urlSmId) {
          setActiveSocialMediaId(urlSmId);
        } else if (matched.socialMediaAuthorId) {
          setActiveSocialMediaId(matched.socialMediaAuthorId);
        }
      }
    }
  }, [clients, posts]);

  // Handler para renovar token de 5 dias
  const handleRenewToken = (postId: string) => {
    const newTok = generateApprovalToken();
    const newExp = calculateTokenExpirationDays(5);
    setPosts(prev => prev.map(p => {
      if (p.id === postId) {
        const updated = {
          ...p,
          approvalToken: newTok,
          tokenExpiresAt: newExp,
          updatedAt: new Date().toISOString()
        };
        if (selectedPostForDetails?.id === postId) setSelectedPostForDetails(updated);
        if (publicApprovalPost?.id === postId) setPublicApprovalPost(updated);
        return updated;
      }
      return p;
    }));
  };

  // Identidade do Social Media Ativo (para separar visualização de clientes por profissional)
  const [activeSocialMediaId, setActiveSocialMediaId] = useState<string>(() => initialClientLink.urlSmId || '');

  const [approvalToastMessage, setApprovalToastMessage] = useState<string | null>(null);

  React.useEffect(() => {
    if (authUser && activeSocialMediaId && !isClientLinkAccess) {
      try { localStorage.setItem('social_saas_active_sm_id', activeSocialMediaId); } catch {}
    }
  }, [activeSocialMediaId, isClientLinkAccess, authUser]);

  // Vincula automaticamente o usuário autenticado à sua identidade exata (Social Media ou Cliente) para evitar vazamento entre contas
  React.useEffect(() => {
    if (isClientLinkAccess || !authUser) return;

    if (authUser.role === 'social_media') {
      const matchedSm = socialMedias.find(
        sm => (sm.email && authUser.email && sm.email.toLowerCase() === authUser.email.toLowerCase()) || sm.id === authUser.id
      );
      const targetSmId = matchedSm?.id || authUser.id;
      if (activeSocialMediaId !== targetSmId) {
        setActiveSocialMediaId(targetSmId);
      }
      return;
    }

    if (authUser.role === 'cliente') {
      const matchedClient = clients.find(
        c => (c.email && authUser.email && c.email.toLowerCase() === authUser.email.toLowerCase()) || c.id === authUser.id
      );
      if (matchedClient && selectedClientId !== matchedClient.id) {
        setSelectedClientId(matchedClient.id);
      }
      return;
    }

    if (socialMedias.length > 0 && !socialMedias.some(sm => sm.id === activeSocialMediaId)) {
      setActiveSocialMediaId(socialMedias[0].id);
    }
  }, [socialMedias, clients, activeSocialMediaId, selectedClientId, authUser, isClientLinkAccess]);

  // Garante criação automática do perfil Social Media ao fazer primeiro acesso/login sem registro prévio
  React.useEffect(() => {
    if (!isRemoteHydrated || isClientLinkAccess || !authUser || authUser.role !== 'social_media') return;
    if (autoCreatedSmForUserRef.current === authUser.id) return;

    const alreadyExists = socialMedias.some(
      sm => (sm.email && authUser.email && sm.email.toLowerCase() === authUser.email.toLowerCase()) || sm.id === authUser.id
    );
    autoCreatedSmForUserRef.current = authUser.id;

    if (!alreadyExists) {
      const newSmProfile: SocialMediaUser = {
        id: authUser.id,
        name: authUser.name || authUser.email.split('@')[0] || 'Social Media',
        email: authUser.email,
        whatsapp: '',
        whatsappNumber: '',
        socialProfile: '',
        pixKey: '',
        assignedClientIds: [],
        totalPostsCreated: 0,
        status: 'ativo'
      };
      setSocialMedias(prev => {
        const existsNow = prev.some(
          sm => (sm.email && newSmProfile.email && sm.email.toLowerCase() === newSmProfile.email.toLowerCase()) || sm.id === newSmProfile.id
        );
        return existsNow ? prev : [...prev, newSmProfile];
      });
      if (hasSupabaseCredentials()) {
        syncSocialMediaToSupabase(newSmProfile);
      }
    }
  }, [isRemoteHydrated, isClientLinkAccess, authUser, socialMedias]);

  const effectiveSmId = currentUserRole === 'social_media'
    ? (activeSocialMediaId || authUser?.id || '')
    : activeSocialMediaId;
  const activeSmObj = socialMedias.find(sm => sm.id === effectiveSmId);
  const urlClientParam = initialClientLink.urlClientId || null;
  const urlSmParam = initialClientLink.urlSmId || null;

  // Clientes acessíveis conforme o perfil atual:
  // Se for Social Media, só visualiza os clientes vinculados a ele (suporta múltiplos Social Medias no mesmo cliente)!
  // Se for Cliente, fica restrito estritamente ao seu próprio espaço de cliente!
  // Se for Gestor, tem visão geral de todos os clientes.
  const userAccessibleClients = currentUserRole === 'social_media'
    ? clients.filter(c => isClientLinkedToSocialMedia(c, effectiveSmId, activeSmObj))
    : currentUserRole === 'cliente'
      ? clients.filter(c => c.id === selectedClientId)
      : clients;

  // Sincroniza selectedClientId caso o cliente selecionado não pertença ao perfil/social media logado
  React.useEffect(() => {
    if (currentUserRole === 'social_media') {
      const isCurrentValid = userAccessibleClients.some(c => c.id === selectedClientId);
      if (!isCurrentValid && userAccessibleClients.length > 0) {
        setSelectedClientId(userAccessibleClients[0].id);
      } else if (!isCurrentValid && selectedClientId) {
        setSelectedClientId('');
      }
    } else if (currentUserRole === 'gestor') {
      const isCurrentValid = clients.some(c => c.id === selectedClientId);
      if (!isCurrentValid && clients.length > 0) {
        setSelectedClientId(clients[0].id);
      }
    }
  }, [currentUserRole, effectiveSmId, userAccessibleClients, clients, selectedClientId]);

  // Verifica se há um cliente válido dentro do escopo permitido para o perfil atual (evita vazamento entre Social Medias)
  const matchedAccessibleClient = userAccessibleClients.find(c => c.id === selectedClientId)
    || (currentUserRole === 'social_media' ? userAccessibleClients[0] : (currentUserRole === 'gestor' ? clients[0] : undefined));

  const hasValidSelectedClient = Boolean(matchedAccessibleClient);
  const selectedClient: ClientProject = matchedAccessibleClient || {
    ...defaultEmptyClient,
    id: '',
    name: currentUserRole === 'social_media' ? 'Nenhum cliente vinculado' : 'Cliente não encontrado'
  };
  const scopedClientId = matchedAccessibleClient ? matchedAccessibleClient.id : '';

  // Social media(s) responsável(is) pelo cliente ativo (sem fallback aleatório para outro SM)
  const clientAssignedSms = getClientAssignedSocialMedias(selectedClient, socialMedias);
  const responsibleSmId = currentUserRole === 'social_media'
    ? effectiveSmId
    : (urlSmParam || selectedClient.assignedSocialMediaId || clientAssignedSms[0]?.id || (selectedClient as any).createdBySocialMediaId);
  const responsibleSm = responsibleSmId ? (socialMedias.find(sm => sm.id === responsibleSmId) || clientAssignedSms[0]) : clientAssignedSms[0];

  // Garante que cliente/social media pai existam no Supabase caso RLS negue escrita em birthday_* (42501)
  const syncBirthdayItemWithAutoRetry = React.useCallback(async (
    tableName: string,
    clientProjectId: string,
    syncFn: () => Promise<BirthdaySyncResult>
  ) => {
    if (!hasSupabaseCredentials()) return;
    let res = await syncFn();
    if (!res.ok && res.rlsDenied) {
      const parentClient = clients.find(c => c.id === clientProjectId) || matchedAccessibleClient;
      const parentSm = responsibleSm || activeSmObj;
      if (parentSm) await syncSocialMediaToSupabase(parentSm);
      if (parentClient && parentClient.id && parentClient.id !== 'novo-cliente') {
        await syncClientToSupabase(parentClient);
      }
      res = await syncFn();
    }

    if (res.ok) {
      setBirthdayDbStatus(prev => ({
        ...prev,
        checked: true,
        missingTables: prev.missingTables.filter(t => t !== tableName),
        lastError: null
      }));
    } else {
      setBirthdayDbStatus(prev => ({
        ...prev,
        checked: true,
        missingTables: res.missingTable
          ? Array.from(new Set([...prev.missingTables, tableName]))
          : prev.missingTables,
        lastError: res.missingTable
          ? prev.lastError
          : res.rlsDenied
            ? `Permissão negada pelo Supabase (RLS) ao gravar em ${tableName}. Execute o SQL atualizado no Supabase.`
            : (res.error || `Erro ao gravar em ${tableName}`)
      }));
    }
  }, [clients, matchedAccessibleClient, responsibleSm, activeSmObj]);

  const handleRetryBirthdayDbSync = React.useCallback(async () => {
    if (!hasSupabaseCredentials() || !scopedClientId || scopedClientId === 'novo-cliente') return;
    setBirthdayDbStatus(prev => ({ ...prev, isSyncing: true, lastError: null }));
    try {
      const res = await syncAllBirthdaysToSupabase({
        client: matchedAccessibleClient,
        socialMedia: responsibleSm || activeSmObj || null,
        backgrounds: birthdayBackgrounds.filter(b => b.clientProjectId === scopedClientId),
        groups: birthdayGroups.filter(g => g.clientProjectId === scopedClientId),
        messages: birthdayMessages.filter(m => m.clientProjectId === scopedClientId),
        people: birthdayPeople.filter(p => p.clientProjectId === scopedClientId),
        auditLogs: birthdayAuditLogs.filter(a => a.clientProjectId === scopedClientId)
      });
      setBirthdayDbStatus({
        checked: true,
        missingTables: res.missingTables,
        lastError: res.missingTables.length > 0
          ? null
          : res.rlsDenied
            ? 'Permissão negada pelo Supabase (RLS). Execute o script md/SUPABASE_EXECUCAO.sql no Supabase SQL Editor.'
            : (res.error || null),
        isSyncing: false
      });
    } catch (err: any) {
      setBirthdayDbStatus(prev => ({
        ...prev,
        checked: true,
        isSyncing: false,
        lastError: err?.message || 'Erro ao sincronizar Aniversariantes com o Supabase.'
      }));
    }
  }, [
    scopedClientId, matchedAccessibleClient, responsibleSm, activeSmObj,
    birthdayBackgrounds, birthdayGroups, birthdayMessages, birthdayPeople, birthdayAuditLogs
  ]);

  // Inicializa apenas a moldura modelo padrão e mensagens base por cliente válido.
  // Grupos de aniversariantes são 100% independentes por cliente (não replica Adultos/Adolescentes/Crianças automaticamente).
  React.useEffect(() => {
    if (!isRemoteHydrated || !hasValidSelectedClient || !scopedClientId || scopedClientId === 'novo-cliente') return;
    const hasBg = birthdayBackgrounds.some(b => b.clientProjectId === scopedClientId);
    const hasMsg = birthdayMessages.some(m => m.clientProjectId === scopedClientId);

    const sbReady = hasSupabaseCredentials();
    if (!hasBg) {
      const defaultBgId = `bg-init-${scopedClientId}`;
      const cutout = { x: 22, y: 11, width: 56, height: 48 };
      const sampleUrl = typeof document !== 'undefined' ? createSampleTransparentFrameDataUrl() : '';
      if (sampleUrl) {
        const newBg: BirthdayBackground = {
          id: defaultBgId,
          clientProjectId: scopedClientId,
          name: 'Moldura Modelo Padrão',
          imageUrl: sampleUrl,
          width: 900,
          height: 900,
          cutoutRect: cutout,
          defaultElements: getDefaultElementSet(cutout),
          aiAnalysisNotes: 'Moldura inicial transparente pronta para envio de fotos.',
          createdAt: new Date().toISOString(),
          createdByName: 'Sistema'
        };
        setBirthdayBackgrounds(prev => (prev.some(b => b.id === newBg.id) ? prev : [...prev, newBg]));
        if (sbReady) void syncBirthdayItemWithAutoRetry('birthday_backgrounds', scopedClientId, () => syncBirthdayBackgroundToSupabase(newBg));
      }
    }

    if (!hasMsg) {
      const seedMessages: BirthdayMessage[] = [
        {
          id: `msg-init-1-${scopedClientId}`,
          clientProjectId: scopedClientId,
          title: 'Bênçãos & Alegria',
          text: 'Que Deus abençoe grandemente sua vida com muita saúde, paz, fé e alegrias todos os dias!',
          createdAt: new Date().toISOString()
        },
        {
          id: `msg-init-2-${scopedClientId}`,
          clientProjectId: scopedClientId,
          title: 'Gratidão & Luz',
          text: 'Celebramos hoje o dom da sua vida! Desejamos um novo ciclo repleto de realizações e felicidade.',
          createdAt: new Date().toISOString()
        }
      ];
      setBirthdayMessages(prev => {
        const existingIds = new Set(prev.map(m => m.id));
        const toAdd = seedMessages.filter(m => !existingIds.has(m.id));
        return toAdd.length > 0 ? [...prev, ...toAdd] : prev;
      });
      if (sbReady) {
        seedMessages.forEach(m => {
          void syncBirthdayItemWithAutoRetry('birthday_messages', scopedClientId, () => syncBirthdayMessageToSupabase(m));
        });
      }
    }

    // Remove grupos auto-semeados antigos (Adultos/Adolescentes/Crianças) apenas se nunca foram usados
    // (0 pessoas cadastradas, sem fundos PNG personalizados e sem edição de nome)
    if (!cleanedAutoSeededClientsRef.current.has(scopedClientId)) {
      cleanedAutoSeededClientsRef.current.add(scopedClientId);
      const clientGrps = birthdayGroups.filter(g => g.clientProjectId === scopedClientId);
      const autoSeededIds = new Set([
        `grp-adultos-${scopedClientId}`,
        `grp-adolescentes-${scopedClientId}`,
        `grp-criancas-${scopedClientId}`
      ]);
      const autoSeededNames = new Set(['Adultos', 'Adolescentes', 'Crianças']);
      const clientPplCount = birthdayPeople.filter(p => p.clientProjectId === scopedClientId).length;
      const hasCustomBg = birthdayBackgrounds.some(
        b => b.clientProjectId === scopedClientId && b.id !== `bg-init-${scopedClientId}`
      );
      if (
        clientGrps.length > 0 &&
        clientPplCount === 0 &&
        !hasCustomBg &&
        clientGrps.every(g => autoSeededIds.has(g.id) && autoSeededNames.has(g.name))
      ) {
        const idsToRemove = new Set(clientGrps.map(g => g.id));
        setBirthdayGroups(prev => prev.filter(g => !idsToRemove.has(g.id)));
        if (sbReady) {
          clientGrps.forEach(g => { void deleteBirthdayGroupFromSupabase(g.id); });
        }
      }
    }
  }, [isRemoteHydrated, hasValidSelectedClient, scopedClientId, birthdayBackgrounds, birthdayGroups, birthdayMessages, birthdayPeople]);

  // Filtered Posts for Active Client:
  // O cliente só vai enxergar os rascunhos do social media vinculado ao seu atendimento.
  // O social media só vai enxergar os rascunhos dos clientes vinculados a ele e criados por ele.
  const clientPosts = posts.filter(p => {
    if (!scopedClientId || p.clientProjectId !== scopedClientId) return false;
    if (currentUserRole === 'social_media') {
      if (p.socialMediaAuthorId && p.socialMediaAuthorId !== activeSocialMediaId) {
        return false;
      }
    } else if (currentUserRole === 'cliente') {
      const expectedSmId = urlSmParam || selectedClient?.assignedSocialMediaId;
      if (expectedSmId && p.socialMediaAuthorId && p.socialMediaAuthorId !== expectedSmId) {
        return false;
      }
    }
    return true;
  });
  
  const filteredPosts = clientPosts.filter(p => {
    const matchesStatus = currentUserRole === 'cliente' || statusFilter === 'todos' || p.status === statusFilter;
    const matchesSearch = p.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          p.caption.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  // Filtered Inspirations for Active Client
  const clientInspirations = scopedClientId
    ? inspirations.filter(i => i.clientProjectId === scopedClientId)
    : [];

  // Counts for Badges
  const draftsCount = clientPosts.filter(p => p.status === 'rascunho').length;
  const changesRequestedCount = clientPosts.filter(p => p.status === 'alterar').length;
  const approvedCount = clientPosts.filter(p => p.status === 'aprovado').length;
  const clientTasks = scopedClientId
    ? tasks.filter(t => t.clientProjectId === scopedClientId)
    : [];
  const pendingTasksCount = clientTasks.filter(t => t.status === 'novo' || t.status === 'em_andamento').length;

  // Dados filtrados do módulo Aniversariantes para o cliente ativo
  const clientBdayBackgrounds = scopedClientId ? birthdayBackgrounds.filter(b => b.clientProjectId === scopedClientId) : [];
  const clientBdayGroups = scopedClientId ? birthdayGroups.filter(g => g.clientProjectId === scopedClientId) : [];
  const clientBdayMessages = scopedClientId ? birthdayMessages.filter(m => m.clientProjectId === scopedClientId) : [];
  const clientBdayPeople = scopedClientId ? birthdayPeople.filter(p => p.clientProjectId === scopedClientId) : [];
  const clientBdayAuditLogs = scopedClientId ? birthdayAuditLogs.filter(a => a.clientProjectId === scopedClientId) : [];
  const clientBdayInvites = scopedClientId ? birthdayInvites.filter(i => i.clientProjectId === scopedClientId) : [];

  // Handlers
  const handleUpdatePostStatus = (postId: string, newStatus: PostStatus) => {
    const targetPost = posts.find(p => p.id === postId);
    const now = new Date();
    const nowIso = now.toISOString();
    const approverName = currentUserRole === 'cliente' 
      ? (selectedClient.contactName || selectedClient.name || 'Cliente') 
      : currentUserRole === 'social_media' ? (responsibleSm?.name || 'Social Media') : 'Gestor';

    if (newStatus === 'aprovado' && targetPost) {
      const postClient = clients.find(c => c.id === targetPost.clientProjectId) || selectedClient;
      const postSm = socialMedias.find(sm => sm.id === (targetPost.socialMediaAuthorId || postClient?.assignedSocialMediaId));
      const effectiveRate = postSm?.customFeePerPost !== undefined ? postSm.customFeePerPost : feePerPost;

      const alreadyRecorded = approvalRecords.some(r => r.postId === postId);
      if (!alreadyRecorded) {
        const record: ApprovalRecord = {
          id: `appr-${Date.now()}-${postId}`,
          postId: targetPost.id,
          postTitle: targetPost.title,
          clientProjectId: targetPost.clientProjectId,
          clientName: postClient?.name || 'Cliente',
          socialMediaId: postSm?.id || targetPost.socialMediaAuthorId,
          socialMediaName: postSm?.name || 'Social Media',
          approvedAt: nowIso,
          approvedByRole: currentUserRole,
          approvedByName: approverName,
          approvedByPhone: currentUserRole === 'cliente' ? postClient?.whatsappNumber : postSm?.whatsapp,
          approvedByEmail: currentUserRole === 'cliente' ? postClient?.email : postSm?.email,
          pricePerPostSnapshot: postClient?.pricePerPost ?? 150,
          feePerPostSnapshot: effectiveRate,
          billingStatus: 'computado'
        };
        setApprovalRecords(prev => [record, ...prev]);
        syncApprovalRecordToSupabase(record);
      }
    }

    if (isClientLinkAccess && targetPost?.approvalToken) {
      if (newStatus === 'aprovado') {
        if (hasSupabaseCredentials()) {
          submitPublicApprovalActionToSupabase({
            token: targetPost.approvalToken,
            action: 'approve',
            authorName: approverName
          });
        }
        submitLocalPublicPostAction(targetPost.approvalToken, {
          action: 'approve',
          authorName: approverName
        });
      }
    }

    setPosts(prev => prev.map(p => {
      if (p.id === postId) {
        const formattedTimestamp = now.toLocaleDateString('pt-BR', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        });

        let updatedComments = p.comments;

        // Se for aprovação, registra comentário oficial de aprovação com data e hora (sem duplicar)
        if (newStatus === 'aprovado') {
          const alreadyHasApprovalComment = p.comments.some(c =>
            c.text.toLowerCase().includes('post aprovado com sucesso') ||
            c.text.toLowerCase().includes('projeto aprovado')
          );

          if (!alreadyHasApprovalComment) {
            const approvalComment: Comment = {
              id: `c-appr-${Date.now()}`,
              authorRole: currentUserRole,
              authorName: approverName,
              text: '🎉 Post aprovado com sucesso! Este conteúdo será programado para postagem.',
              timestamp: formattedTimestamp
            };
            updatedComments = [...p.comments, approvalComment];

            // Auditoria no Supabase se configurado
            if (!isClientLinkAccess) {
              auditPostCommentToSupabase({
                id: approvalComment.id,
                postId: p.id,
                postTitle: p.title,
                clientId: p.clientProjectId,
                authorRole: currentUserRole,
                authorName: approverName,
                text: approvalComment.text
              });
            }
          }

          // Mensagem de agradecimento e confirmação de agendamento
          setApprovalToastMessage('🎉 Muito obrigado! O post foi aprovado com sucesso e registrado para faturamento.');
          setTimeout(() => setApprovalToastMessage(null), 8000);
        }

        const updated = { 
          ...p, 
          status: newStatus, 
          comments: updatedComments,
          approvedAt: newStatus === 'aprovado' ? (p.approvedAt || nowIso) : p.approvedAt,
          approvedBy: newStatus === 'aprovado' ? (p.approvedBy || approverName) : p.approvedBy,
          updatedAt: nowIso 
        };

        if (selectedPostForDetails?.id === postId) {
          setSelectedPostForDetails(updated);
        }
        return updated;
      }
      return p;
    }));
  };

  const handleTogglePublished = (postId: string, isPublished: boolean) => {
    setPosts(prev => prev.map(p => {
      if (p.id === postId) {
        const updated = { ...p, isPublished, updatedAt: new Date().toISOString() };
        if (selectedPostForDetails?.id === postId) {
          setSelectedPostForDetails(updated);
        }
        return updated;
      }
      return p;
    }));

    // Quando o social media postar (isPublished === true), a tarefa atrelada muda automaticamente para 'concluido'
    if (isPublished) {
      const targetPost = posts.find(p => p.id === postId);
      setTasks(prev => prev.map(t => {
        if (t.linkedPostId === postId || (targetPost?.linkedTaskId && t.id === targetPost.linkedTaskId)) {
          const updatedTask: ClientTask = { ...t, status: 'concluido', updatedAt: new Date().toISOString() };
          if (hasSupabaseCredentials()) {
            syncTaskToSupabase(updatedTask);
          }
          return updatedTask;
        }
        return t;
      }));
    }
  };

  const handleConfirmPreviewCleanup = (postId: string) => {
    setPosts(prev => prev.map(p => {
      if (p.id === postId) {
        const updated = { ...p, previewCleanedUp: true, updatedAt: new Date().toISOString() };
        if (selectedPostForDetails?.id === postId) {
          setSelectedPostForDetails(updated);
        }
        return updated;
      }
      return p;
    }));
  };

  const handleUpdatePostSocialNetworks = (postId: string, socialNetworks: SocialNetwork[]) => {
    setPosts(prev => prev.map(p => {
      if (p.id === postId) {
        const updated = { ...p, socialNetworks, updatedAt: new Date().toISOString() };
        if (selectedPostForDetails?.id === postId) {
          setSelectedPostForDetails(updated);
        }
        return updated;
      }
      return p;
    }));
  };

  const handleAddComment = (
    postId: string, 
    commentText: string,
    metadata?: { authorPhone?: string; authorEmail?: string; authorName?: string; authorRole?: UserRole }
  ) => {
    const role = metadata?.authorRole || currentUserRole;
    const authorName = metadata?.authorName?.trim() || (
      role === 'cliente' ? (selectedClient.contactName || selectedClient.name || 'Cliente') :
      role === 'social_media' ? (responsibleSm?.name || 'Social Media') : 'Gestor'
    );

    const newCommentObj: Comment = {
      id: `c-${Date.now()}`,
      authorRole: role,
      authorName,
      text: commentText,
      timestamp: new Date().toLocaleDateString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    };

    const targetPost = posts.find(p => p.id === postId);

    if (isClientLinkAccess && targetPost?.approvalToken) {
      const isAdjustment = commentText.startsWith('[Instrução de Ajuste]:');
      const cleanComment = isAdjustment
        ? commentText.replace('[Instrução de Ajuste]:', '').trim()
        : commentText;
      if (hasSupabaseCredentials()) {
        submitPublicApprovalActionToSupabase({
          token: targetPost.approvalToken,
          action: isAdjustment ? 'request_change' : 'comment',
          comment: cleanComment,
          authorName
        });
      }
      submitLocalPublicPostAction(targetPost.approvalToken, {
        action: isAdjustment ? 'request_change' : 'comment',
        comment: cleanComment,
        authorName
      });
    } else {
      // Auditoria de Comentários no Supabase (se configurado)
      auditPostCommentToSupabase({
        id: newCommentObj.id,
        postId,
        postTitle: targetPost?.title,
        clientId: targetPost?.clientProjectId || scopedClientId,
        authorRole: role,
        authorName,
        text: commentText
      });
    }

    setPosts(prev => prev.map(p => {
      if (p.id === postId) {
        const updated = {
          ...p,
          comments: [...p.comments, newCommentObj]
        };
        if (selectedPostForDetails?.id === postId) {
          setSelectedPostForDetails(updated);
        }
        if (publicApprovalPost?.id === postId) {
          setPublicApprovalPost(updated);
        }
        return updated;
      }
      return p;
    }));
  };

  const handleUpdatePostFields = (postId: string, fields: Partial<PostItem>) => {
    setPosts(prev => prev.map(p => {
      if (p.id === postId) {
        const updated = {
          ...p,
          ...fields,
          updatedAt: new Date().toISOString()
        };
        if (selectedPostForDetails?.id === postId) setSelectedPostForDetails(updated);
        if (publicApprovalPost?.id === postId) setPublicApprovalPost(updated);
        return updated;
      }
      return p;
    }));
  };

  const handleCreatePost = (newPostData: Omit<PostItem, 'id' | 'createdAt' | 'updatedAt' | 'comments'>) => {
    const targetClientId = newPostData.clientProjectId || scopedClientId;
    if (!targetClientId) return;

    const authorSmId = currentUserRole === 'social_media' 
      ? activeSocialMediaId 
      : (selectedClient.assignedSocialMediaId || activeSocialMediaId);

    const newPost: PostItem = {
      ...newPostData,
      id: `post-${Date.now()}`,
      clientProjectId: targetClientId,
      socialMediaAuthorId: authorSmId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      comments: [
        {
          id: `c-${Date.now()}`,
          authorRole: currentUserRole,
          authorName: currentUserRole === 'social_media' ? (responsibleSm?.name || 'Social Media') : 'Gestor',
          text: newPostData.linkedTaskId 
            ? 'Projeto criado a partir de tarefa solicitada pelo cliente.'
            : 'Projeto criado para aprovação do cliente.',
          timestamp: new Date().toLocaleDateString('pt-BR', { hour: '2-digit', minute: '2-digit' })
        }
      ]
    };

    const nextPosts = [newPost, ...posts];
    setPosts(nextPosts);
    saveSharedServerStatePatch({ posts: nextPosts }, serverAuthToken);
    if (hasSupabaseCredentials()) {
      syncPostToSupabase(newPost);
    }
    
    // Se o post foi gerado a partir de uma tarefa solicitada pelo cliente, vincula o ID do post à tarefa e atualiza para 'em_andamento'
    if (newPostData.linkedTaskId) {
      setTasks(prev => prev.map(t => {
        if (t.id === newPostData.linkedTaskId) {
          const updatedTask: ClientTask = {
            ...t,
            status: 'em_andamento',
            linkedPostId: newPost.id,
            updatedAt: new Date().toISOString()
          };
          syncTaskToSupabase(updatedTask);
          return updatedTask;
        }
        return t;
      }));
    }

    // Auto add whatsapp notification
    setNotificationHistory(prev => [
      {
        recipientPhone: selectedClient.whatsappNumber,
        recipientName: selectedClient.contactName,
        type: 'novo_rascunho',
        postTitle: newPost.title,
        customMessage: `Novo projeto de post "${newPost.title}" enviado para aprovação.`
      },
      ...prev
    ]);
  };

  // Handlers para Tarefas Solicitadas pelo Cliente (gravando imediatamente no Supabase + Servidor)
  const handleAddTask = async (newTaskData: Omit<ClientTask, 'id' | 'createdAt' | 'updatedAt'>) => {
    const newTask: ClientTask = {
      ...newTaskData,
      id: `task-${Date.now()}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    const nextTasks = [newTask, ...tasks];
    setTasks(nextTasks);
    saveSharedServerStatePatch({ tasks: nextTasks }, serverAuthToken);
    if (hasSupabaseCredentials()) {
      if (isClientLinkAccess && newTask.clientProjectId) {
        const rpcRes = await submitPublicMuralTaskToSupabase({
          clientId: newTask.clientProjectId,
          id: newTask.id,
          title: newTask.title,
          description: newTask.description,
          deadline: newTask.deadline,
          authorName: newTask.createdByName
        });
        if (!rpcRes.handledByRpc) {
          const res = await syncTaskToSupabase(newTask);
          if (res.missingTable) setTasksTableMissingInSupabase(true);
          else if (res.success) setTasksTableMissingInSupabase(false);
        }
      } else {
        const res = await syncTaskToSupabase(newTask);
        if (res.missingTable) setTasksTableMissingInSupabase(true);
        else if (res.success) setTasksTableMissingInSupabase(false);
      }
    }
  };

  const handleUpdateTask = async (updatedTask: ClientTask) => {
    const timestampedTask: ClientTask = { ...updatedTask, updatedAt: new Date().toISOString() };
    const nextTasks = tasks.map(t => t.id === updatedTask.id ? timestampedTask : t);
    setTasks(nextTasks);
    saveSharedServerStatePatch({ tasks: nextTasks }, serverAuthToken);
    if (hasSupabaseCredentials()) {
      const res = await syncTaskToSupabase(timestampedTask);
      if (res.missingTable) setTasksTableMissingInSupabase(true);
      else if (res.success) setTasksTableMissingInSupabase(false);
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    const nextTasks = tasks.filter(t => t.id !== taskId);
    setTasks(nextTasks);
    saveSharedServerStatePatch({ tasks: nextTasks }, serverAuthToken);
    if (hasSupabaseCredentials()) {
      await deleteTaskFromSupabase(taskId);
    }
  };

  const handleConvertTaskToPost = async (task: ClientTask) => {
    // Ao transformar em rascunho, o status já muda para 'em_andamento'
    const updatedTask: ClientTask = { ...task, status: 'em_andamento' as TaskStatus, updatedAt: new Date().toISOString() };
    const nextTasks = tasks.map(t => t.id === task.id ? updatedTask : t);
    setTasks(nextTasks);
    saveSharedServerStatePatch({ tasks: nextTasks }, serverAuthToken);
    if (hasSupabaseCredentials()) {
      syncTaskToSupabase(updatedTask);
    }
    setConvertingTask(task);
    setIsNewPostModalOpen(true);
  };

  const handleAddInspiration = (newInsp: Omit<InspirationFile, 'id' | 'createdAt'>) => {
    const created: InspirationFile = {
      ...newInsp,
      id: `insp-${Date.now()}`,
      createdAt: new Date().toISOString()
    };
    setInspirations([created, ...inspirations]);
    if (hasSupabaseCredentials()) {
      syncInspirationToSupabase(created);
    }
  };

  const handleDeleteInspiration = (id: string) => {
    setInspirations(inspirations.filter(i => i.id !== id));
    if (hasSupabaseCredentials()) {
      deleteInspirationFromSupabase(id);
    }
  };

  const handleUpdateInspiration = (updatedInspiration: InspirationFile) => {
    setInspirations(prev => prev.map(i => i.id === updatedInspiration.id ? updatedInspiration : i));
    if (hasSupabaseCredentials()) {
      syncInspirationToSupabase(updatedInspiration);
    }
  };

  const handleSaveReceipt = (savedReceipt: BillingReceipt) => {
    const existingIdx = receipts.findIndex(r => r.id === savedReceipt.id);
    if (existingIdx >= 0) {
      const updatedArr = [...receipts];
      updatedArr[existingIdx] = savedReceipt;
      setReceipts(updatedArr);
    } else {
      setReceipts([...receipts, savedReceipt]);
    }
    // Marca os registros de aprovação desse cliente como faturados quando o recibo é salvo
    setApprovalRecords(prev => prev.map(rec => {
      if (rec.clientProjectId === savedReceipt.clientProjectId && rec.billingStatus === 'computado') {
        const updatedRec: ApprovalRecord = { ...rec, billingStatus: 'faturado' };
        syncApprovalRecordToSupabase(updatedRec);
        return updatedRec;
      }
      return rec;
    }));

    // Sincroniza o recibo com o Supabase (incluindo URL da assinatura digitalizada)
    syncReceiptToSupabase(savedReceipt);
  };

  // Envio direto do alerta via WhatsApp (garante sincronização prévia no Supabase e servidor para o card rico de preview)
  const handleSendWhatsAppAlert = (postId: string, messageText: string) => {
    const targetPost = posts.find(p => p.id === postId);
    const targetClient = targetPost
      ? (clients.find(c => c.id === targetPost.clientProjectId) || selectedClient)
      : selectedClient;
    saveSharedServerStatePatch({ posts, clients }, serverAuthToken);
    if (hasSupabaseCredentials()) {
      if (targetClient?.id) syncClientToSupabase(targetClient);
      if (targetPost) syncPostToSupabase(targetPost);
    }
    const tokenUrl = targetPost ? buildApprovalUrl(targetPost.approvalToken || 'token') : '';
    const textToSend = messageText.trim() || `Olá ${targetClient.contactName || targetClient.name}! 🎨\n\nConfira a prévia da publicação "${targetPost?.title || 'Novo Post'}" para aprovação:\n\n${tokenUrl}`;
    openWhatsAppDirect(targetClient.whatsappNumber, textToSend);
  };

  // Envio direto do recibo via WhatsApp
  const handleSendWhatsAppReceipt = (receipt: BillingReceipt) => {
    const text = `Olá ${selectedClient.contactName || selectedClient.name}!\n\nSegue o Recibo de Prestação de Serviços ${receipt.receiptNumber} (${receipt.period}) no valor total de R$ ${receipt.totalAmount.toFixed(2)} emitido com sucesso.\n\nAgradecemos a parceria!`;
    openWhatsAppDirect(selectedClient.whatsappNumber, text);
  };

  // Envio da tela completa do Mural de Posts e Aprovações para o WhatsApp com isolamento de projetos
  const handleSendEntireMuralWhatsApp = () => {
    if (!hasValidSelectedClient || !scopedClientId) return;
    saveSharedServerStatePatch({ posts, clients }, serverAuthToken);
    if (hasSupabaseCredentials() && selectedClient?.id) {
      syncClientToSupabase(selectedClient);
    }
    const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
    const authorSmId = currentUserRole === 'social_media'
      ? activeSocialMediaId
      : (selectedClient.assignedSocialMediaId || activeSocialMediaId);
    const authorSm = socialMedias.find(sm => sm.id === authorSmId);
    const muralUrl = `${currentOrigin}/mural/${encodeURIComponent(scopedClientId)}?sm=${encodeURIComponent(authorSmId)}`;
    const smName = authorSm?.name ? ` com ${authorSm.name}` : '';
    const text = `Olá ${selectedClient.contactName || selectedClient.name}!\n\nSegue o link do seu Mural Exclusivo de Posts & Aprovações da ${selectedClient.name}${smName}:\n\n${muralUrl}\n\nAcesse pelo cartão acima para visualizar todas as publicações, conferir legendas e aprovar online!`;
    openWhatsAppDirect(selectedClient.whatsappNumber, text);
  };

  const syncClientAssignmentInSocialMedias = (clientId: string, smIds: string[]) => {
    const allowedSet = new Set(smIds.filter(Boolean));
    setSocialMedias(prev => prev.map(sm => {
      const currentIds = sm.assignedClientIds || [];
      if (allowedSet.has(sm.id)) {
        return currentIds.includes(clientId) ? sm : { ...sm, assignedClientIds: [...currentIds, clientId] };
      }
      if (currentIds.includes(clientId)) {
        return { ...sm, assignedClientIds: currentIds.filter(id => id !== clientId) };
      }
      return sm;
    }));
  };

  const handleUpdateClient = (updatedClient: ClientProject) => {
    const rawIds = new Set<string>(getClientSocialMediaIds(updatedClient));
    if (currentUserRole === 'social_media' && effectiveSmId) {
      rawIds.add(effectiveSmId);
    }
    const normalizedIds = Array.from(rawIds);
    const primarySmId =
      (updatedClient.assignedSocialMediaId && normalizedIds.includes(updatedClient.assignedSocialMediaId))
        ? updatedClient.assignedSocialMediaId
        : normalizedIds[0];

    const normalizedClient: ClientProject = {
      ...updatedClient,
      assignedSocialMediaId: primarySmId,
      assignedSocialMediaIds: normalizedIds,
      createdBySocialMediaId: updatedClient.createdBySocialMediaId || primarySmId
    };
    setClients(prev => prev.map(c => c.id === normalizedClient.id ? normalizedClient : c));
    syncClientAssignmentInSocialMedias(normalizedClient.id, normalizedIds);
    syncClientToSupabase(normalizedClient);
  };

  const handleAddClient = (newClient: ClientProject) => {
    const rawIds = new Set<string>(getClientSocialMediaIds(newClient));
    if (currentUserRole === 'social_media' && effectiveSmId) {
      rawIds.add(effectiveSmId);
    } else if (rawIds.size === 0 && activeSocialMediaId) {
      rawIds.add(activeSocialMediaId);
    }
    const normalizedIds = Array.from(rawIds);
    const primarySmId =
      (newClient.assignedSocialMediaId && normalizedIds.includes(newClient.assignedSocialMediaId))
        ? newClient.assignedSocialMediaId
        : normalizedIds[0];

    const clientWithAuthor: ClientProject = {
      ...newClient,
      assignedSocialMediaId: primarySmId,
      assignedSocialMediaIds: normalizedIds,
      createdBySocialMediaId: currentUserRole === 'social_media'
        ? effectiveSmId
        : (newClient.createdBySocialMediaId || primarySmId)
    };
    setClients(prev => {
      const exists = prev.some(c => c.id === clientWithAuthor.id);
      if (exists) return prev.map(c => c.id === clientWithAuthor.id ? clientWithAuthor : c);
      return [...prev, clientWithAuthor];
    });
    syncClientAssignmentInSocialMedias(clientWithAuthor.id, normalizedIds);
    setSelectedClientId(clientWithAuthor.id);
    syncClientToSupabase(clientWithAuthor);
  };

  const handleDeleteClient = async (clientId: string) => {
    // Remover da lista de clientes e limpar vínculo em socialMedias
    setClients(prev => prev.filter(c => c.id !== clientId));
    setSocialMedias(prev => prev.map(sm =>
      (sm.assignedClientIds || []).includes(clientId)
        ? { ...sm, assignedClientIds: (sm.assignedClientIds || []).filter(id => id !== clientId) }
        : sm
    ));

    // Se o cliente deletado for o cliente selecionado atualmente, trocar para outro cliente acessível
    if (selectedClientId === clientId) {
      const remaining = userAccessibleClients.filter(c => c.id !== clientId);
      setSelectedClientId(remaining[0]?.id || '');
    }

    // Remover posts vinculados a esse cliente
    setPosts(prev => prev.filter(p => p.clientProjectId !== clientId));

    // Remover tarefas vinculadas a esse cliente
    setTasks(prev => prev.filter(t => t.clientProjectId !== clientId));

    // Deletar no Supabase se configurado
    if (isSupabaseConfigured) {
      try {
        await deleteClientFromSupabase(clientId);
      } catch (err) {
        console.warn('Erro ao deletar cliente no Supabase:', err);
      }
    }
  };

  const handleDeletePost = async (postId: string) => {
    const deletedAt = new Date().toISOString();

    // Preserva o Registro Oficial de Aprovação (caso o post já estivesse aprovado) para computação de faturamento
    setApprovalRecords(prev => prev.map(rec => {
      if (rec.postId === postId && !rec.postDeletedAt) {
        const updatedRec: ApprovalRecord = { ...rec, postDeletedAt: deletedAt };
        syncApprovalRecordToSupabase(updatedRec);
        return updatedRec;
      }
      return rec;
    }));

    // Remover do estado de posts
    setPosts(prev => prev.filter(p => p.id !== postId));

    // Desvincular post de tarefas se estiver vinculado
    setTasks(prev => prev.map(t => {
      if (t.linkedPostId === postId) {
        const updatedTask: ClientTask = { ...t, linkedPostId: undefined, updatedAt: new Date().toISOString() };
        if (hasSupabaseCredentials()) {
          syncTaskToSupabase(updatedTask);
        }
        return updatedTask;
      }
      return t;
    }));

    if (selectedPostForDetails?.id === postId) {
      setSelectedPostForDetails(null);
    }
    if (publicApprovalPost?.id === postId) {
      setPublicApprovalPost(null);
    }

    // Deletar no Supabase se configurado
    if (isSupabaseConfigured) {
      try {
        await deletePostFromSupabase(postId);
      } catch (err) {
        console.warn('Erro ao deletar post no Supabase:', err);
      }
    }
  };

  const handleChangeMetricsAccess = (clientId: string, access: ClientProject['metricsAccess']) => {
    setClients(clients.map(c => c.id === clientId ? { ...c, metricsAccess: access } : c));
  };

  const handleAddSocialMedia = (newSM: Omit<SocialMediaUser, 'id'>) => {
    const created: SocialMediaUser = {
      ...newSM,
      id: `sm-${Date.now()}`
    };
    setSocialMedias(prev => [...prev, created]);
    if (created.assignedClientIds && created.assignedClientIds.length > 0) {
      setClients(prev => prev.map(c => {
        if (!created.assignedClientIds.includes(c.id)) return c;
        const nextIds = Array.from(new Set([...getClientSocialMediaIds(c), created.id]));
        const updatedClient: ClientProject = {
          ...c,
          assignedSocialMediaId: c.assignedSocialMediaId || created.id,
          assignedSocialMediaIds: nextIds
        };
        syncClientToSupabase(updatedClient);
        return updatedClient;
      }));
    }
    syncSocialMediaToSupabase(created);
  };

  const handleUpdateSocialMedia = (updatedSm: SocialMediaUser) => {
    setSocialMedias(prev => prev.map(sm => sm.id === updatedSm.id ? updatedSm : sm));
    const assignedIds = updatedSm.assignedClientIds || [];
    setClients(prev => prev.map(c => {
      const currentSmIds = getClientSocialMediaIds(c);
      if (assignedIds.includes(c.id)) {
        if (!currentSmIds.includes(updatedSm.id)) {
          const nextIds = Array.from(new Set([...currentSmIds, updatedSm.id]));
          const updatedClient: ClientProject = {
            ...c,
            assignedSocialMediaId: c.assignedSocialMediaId || updatedSm.id,
            assignedSocialMediaIds: nextIds
          };
          syncClientToSupabase(updatedClient);
          return updatedClient;
        }
        return c;
      }
      if (currentSmIds.includes(updatedSm.id)) {
        const nextIds = currentSmIds.filter(id => id !== updatedSm.id);
        const nextPrimary = c.assignedSocialMediaId === updatedSm.id ? nextIds[0] : c.assignedSocialMediaId;
        const updatedClient: ClientProject = {
          ...c,
          assignedSocialMediaId: nextPrimary,
          assignedSocialMediaIds: nextIds
        };
        syncClientToSupabase(updatedClient);
        return updatedClient;
      }
      return c;
    }));
    syncSocialMediaToSupabase(updatedSm);
  };

  const handleDeleteSocialMedia = async (smId: string) => {
    setSocialMedias(prev => prev.filter(sm => sm.id !== smId));
    setClients(prev => prev.map(c => {
      const currentSmIds = getClientSocialMediaIds(c);
      if (currentSmIds.includes(smId) || c.assignedSocialMediaId === smId) {
        const nextIds = currentSmIds.filter(id => id !== smId);
        const nextPrimary = c.assignedSocialMediaId === smId ? nextIds[0] : c.assignedSocialMediaId;
        const updatedClient: ClientProject = {
          ...c,
          assignedSocialMediaId: nextPrimary,
          assignedSocialMediaIds: nextIds
        };
        syncClientToSupabase(updatedClient);
        return updatedClient;
      }
      return c;
    }));
    if (isSupabaseConfigured) {
      try {
        const clientDb = getSupabaseClient();
        if (clientDb) {
          await clientDb.from('social_medias').delete().eq('id', smId);
        }
      } catch (err) {
        console.warn('Erro ao deletar social media no Supabase:', err);
      }
    }
  };

  const handleToggleBlockSocialMedia = (smId: string) => {
    setSocialMedias(prev => prev.map(sm => {
      if (sm.id === smId) {
        const nextStatus = sm.status === 'bloqueado' ? 'ativo' : 'bloqueado';
        const updated = { ...sm, status: nextStatus };
        syncSocialMediaToSupabase(updated);
        return updated;
      }
      return sm;
    }));
  };

  const handleUpdateSocialMediaFee = (smId: string, customFeePerPost?: number) => {
    setSocialMedias(prev => prev.map(sm => {
      if (sm.id === smId) {
        const updated = { ...sm, customFeePerPost };
        syncSocialMediaToSupabase(updated);
        return updated;
      }
      return sm;
    }));
  };

  const handleToggleBlockClient = (clientId: string) => {
    setClients(prev => prev.map(c => {
      if (c.id === clientId) {
        const nextStatus = c.status === 'bloqueado' ? 'ativo' : 'bloqueado';
        return { ...c, status: nextStatus };
      }
      return c;
    }));
  };

  // Link de uso único para convidado preencher seu próprio Card de Aniversariante (?bdayInvite=<token>)
  if (initialClientLink.urlBdayInviteToken) {
    return <BirthdayInviteGuestView token={initialClientLink.urlBdayInviteToken} />;
  }

  // Bloqueio obrigatório de acesso na URL inicial (/) até que o usuário faça login
  if (!isClientLinkAccess && authChecking) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 flex flex-col items-center justify-center gap-3 p-6">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-400" />
        <p className="text-xs text-slate-400 font-medium">Verificando autenticação...</p>
      </div>
    );
  }

  if (!isClientLinkAccess && !authUser) {
    return <LoginGate onAuthenticated={handleAuthenticatedSuccess} />;
  }

  if (isClientLinkAccess && isClientLinkLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 flex flex-col items-center justify-center gap-3 p-6">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-400" />
        <p className="text-xs text-slate-400 font-medium">Carregando espaço exclusivo de aprovação...</p>
      </div>
    );
  }

  if (isClientLinkAccess && !hasValidSelectedClient && !publicApprovalPost) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 text-center space-y-4 shadow-2xl">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-base font-bold text-white">Link não encontrado ou expirado</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Este link exclusivo de aprovação não foi localizado ou não está mais disponível. Solicite um novo link ao seu Social Media ou acesse o painel com login.
          </p>
          <button
            type="button"
            onClick={() => {
              window.history.replaceState({}, '', '/');
              window.location.reload();
            }}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold inline-flex items-center gap-2 transition-all"
          >
            <span>Ir para Tela de Login</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-slate-950 text-slate-100 font-sans antialiased selection:bg-indigo-500 selection:text-white">
      
      {/* Header with Role & Client Selector */}
      <Header
        clients={userAccessibleClients}
        selectedClientId={selectedClientId}
        onSelectClient={setSelectedClientId}
        currentUserRole={currentUserRole}
        onChangeUserRole={(role) => {
          if (isClientLinkAccess || authUser?.role !== 'gestor') return;
          setCurrentUserRole(role);
        }}
        onOpenWhatsAppModal={() => setIsWhatsAppModalOpen(true)}
        onOpenDriveModal={() => setIsDriveModalOpen(true)}
        onOpenAddClientModal={() => setActiveTab('settings')}
        onOpenClientCard={() => setIsClientCardOpen(true)}
        unreadNotificationsCount={draftsCount + changesRequestedCount}
        socialMedias={socialMedias}
        activeSocialMediaId={activeSocialMediaId}
        onSelectSocialMedia={setActiveSocialMediaId}
        searchQuery={searchQuery}
        onSearchChange={(q) => {
          setSearchQuery(q);
          if (q.trim() && activeTab !== 'posts') {
            setActiveTab('posts');
          }
        }}
        authenticatedUser={authUser}
        canSwitchRoles={authUser?.role === 'gestor'}
        onLogout={handleLogout}
      />

      {/* Navigation Tab Bar */}
      <Navigation
        activeTab={activeTab}
        onTabChange={setActiveTab}
        currentUserRole={currentUserRole}
        metricsAccess={selectedClient.metricsAccess}
        draftsCount={draftsCount}
        changesRequestedCount={changesRequestedCount}
        inspirationsCount={clientInspirations.length}
        pendingTasksCount={pendingTasksCount}
        birthdaysCount={clientBdayPeople.length}
      />

      {/* Main Container Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-12">

        {/* Notificação Toast de Agradecimento e Programação de Postagem */}
        {approvalToastMessage && (
          <div className="mb-6 p-4 rounded-2xl bg-gradient-to-r from-emerald-950 via-slate-900 to-teal-950 border border-emerald-500/60 shadow-2xl flex items-center justify-between gap-4 animate-fade-in">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 rounded-xl shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div className="text-xs">
                <strong className="block text-white font-bold text-sm">Post Aprovado com Sucesso!</strong>
                <span className="text-emerald-300">
                  {approvalToastMessage}
                </span>
              </div>
            </div>
            <button
              onClick={() => setApprovalToastMessage(null)}
              className="text-slate-400 hover:text-white p-1 text-xs font-bold"
            >
              ✕
            </button>
          </div>
        )}
        
        {/* TAB 1: POSTS & APROVAÇÕES */}
        {activeTab === 'posts' && (
          <div className="space-y-6">
            
            {/* ============================================================ */}
            {/* FORMATO ENXUTO: CARD 1 - CABEÇALHO DO CLIENTE & SOCIAL MEDIA (Visível em TODAS as visualizações: Gestor, Social Media e Cliente) */}
            {/* ============================================================ */}
            {hasValidSelectedClient ? (
              <div className="bg-gradient-to-r from-[#0c1024] via-[#0f142d] to-[#14102d] border border-indigo-900/60 rounded-3xl p-3 sm:p-4 shadow-xl flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div 
                    onClick={() => setIsClientCardOpen(true)}
                    className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[#141b38] hover:bg-[#1a234a] border border-indigo-500/40 flex items-center justify-center overflow-hidden shrink-0 cursor-pointer transition-all hover:scale-105 shadow-md group"
                    title="Clique para visualizar os dados cadastrados"
                  >
                    {selectedClient.logoUrl ? (
                      <img src={selectedClient.logoUrl} alt={selectedClient.name} className="w-full h-full object-contain p-1" />
                    ) : (
                      <Building2 className="w-6 h-6 text-indigo-400 group-hover:scale-110 transition-transform" />
                    )}
                  </div>

                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-950/50 border border-emerald-500/30 px-2.5 py-0.5 rounded-full">
                        <CheckCircle2 className="w-3 h-3 text-emerald-400" /> ESPAÇO EXCLUSIVO DE ATENDIMENTO
                      </span>
                    </div>

                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <h2 
                        onClick={() => setIsClientCardOpen(true)}
                        className="text-sm sm:text-base font-bold text-white cursor-pointer hover:text-indigo-300 transition-colors flex items-center gap-1.5"
                        title="Clique para visualizar os dados cadastrados deste cliente"
                      >
                        <span className="text-emerald-400 text-xs font-semibold">Cliente:</span>
                        <span>{selectedClient.name}</span>
                      </h2>
                      <span className="text-slate-500 text-xs hidden sm:inline">•</span>
                      <span className="text-xs sm:text-sm text-purple-300 font-medium">
                        {clientAssignedSms.length > 1 ? 'Social Medias:' : 'Social Media:'}{' '}
                        <strong className="text-white font-bold">
                          {clientAssignedSms.length > 0
                            ? clientAssignedSms.map(s => s.name).join(', ')
                            : (responsibleSm?.name || 'Não vinculado')}
                        </strong>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Botão de Atalho para Tarefas */}
                <button
                  type="button"
                  onClick={() => setActiveTab('tasks')}
                  className="border border-amber-500/70 hover:border-amber-400 bg-amber-950/20 hover:bg-amber-950/40 text-amber-400 hover:text-amber-300 font-bold px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-2xl flex items-center gap-2 transition-all shadow-md shrink-0 hover:scale-[1.02] group"
                  title="Acessar tarefas solicitadas pelo cliente"
                >
                  <ClipboardCheck className="w-4 h-4 text-amber-400 group-hover:scale-110 transition-transform" />
                  <span className="text-xs sm:text-sm font-bold text-white">
                    {clientTasks.length} {clientTasks.length === 1 ? 'Tarefa' : 'Tarefas'}
                  </span>
                  <ChevronRight className="w-4 h-4 text-amber-400" />
                </button>
              </div>
            ) : (
              <div className="bg-slate-900 border border-purple-500/40 rounded-3xl p-6 text-center space-y-3 shadow-xl">
                <Building2 className="w-10 h-10 text-purple-400 mx-auto" />
                <h3 className="text-base font-bold text-white">
                  {currentUserRole === 'social_media'
                    ? `Nenhum cliente vinculado a ${responsibleSm?.name || 'este Social Media'}`
                    : 'Nenhum cliente selecionado ou encontrado'}
                </h3>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  {currentUserRole === 'social_media'
                    ? 'Por segurança e privacidade, você visualiza apenas os clientes vinculados ao seu perfil. Cadastre um novo cliente ou solicite ao Gestor a vinculação.'
                    : 'Verifique o link de acesso exclusivo enviado pelo seu Social Media.'}
                </p>
                {currentUserRole !== 'cliente' && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('settings')}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-all"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Cadastrar / Vincular Cliente</span>
                  </button>
                )}
              </div>
            )}

            {/* ============================================================ */}
            {/* FORMATO ENXUTO: CARD 2 - BARRA DE BUSCA, FILTROS & AÇÕES (Oculto para Cliente, pois a busca fica no topo) */}
            {/* ============================================================ */}
            {currentUserRole !== 'cliente' && hasValidSelectedClient && (
            <div className="bg-[#0c1024] border border-indigo-900/60 rounded-3xl p-2.5 sm:p-3 shadow-xl flex flex-wrap items-center justify-between gap-2.5">
              
              {/* Campo de Pesquisa em Pill */}
              <div className="relative flex-1 min-w-[200px] max-w-xs sm:max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Buscar por título ou palavra-chave da legenda..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-[#070b16] text-xs text-white pl-9 pr-4 py-2 rounded-full border border-slate-800/80 focus:outline-none focus:border-indigo-500 placeholder-slate-500"
                />
              </div>

              {/* Filtros em Pill e Botões de Ação (Exclusivos para Social Media e Gestor) */}
              {(currentUserRole === 'social_media' || currentUserRole === 'gestor') && (
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  
                  {/* Todos */}
                  <button
                    type="button"
                    onClick={() => setStatusFilter('todos')}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
                      statusFilter === 'todos' 
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30' 
                        : 'bg-[#0a0f21] text-slate-300 hover:text-white border border-slate-800'
                    }`}
                  >
                    Todos ({clientPosts.length})
                  </button>

                  {/* Projeto */}
                  <button
                    type="button"
                    onClick={() => setStatusFilter('rascunho')}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-1.5 border ${
                      statusFilter === 'rascunho' 
                        ? 'bg-amber-600 text-white border-amber-500 shadow-md shadow-amber-600/30' 
                        : 'border-amber-500/70 text-amber-400 bg-amber-950/20 hover:bg-amber-950/40'
                    }`}
                  >
                    <span className="w-3.5 h-3.5 rounded-full border border-amber-400 text-amber-400 text-[10px] font-black flex items-center justify-center leading-none">!</span>
                    <span>Projeto ({draftsCount})</span>
                  </button>

                  {/* Alterar */}
                  <button
                    type="button"
                    onClick={() => setStatusFilter('alterar')}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-1.5 border ${
                      statusFilter === 'alterar' 
                        ? 'bg-rose-600 text-white border-rose-500 shadow-md shadow-rose-600/30' 
                        : 'border-rose-500/70 text-rose-400 bg-rose-950/20 hover:bg-rose-950/40'
                    }`}
                  >
                    <span className="w-3.5 h-3.5 rounded-full border border-rose-400 text-rose-400 text-[10px] font-black flex items-center justify-center leading-none">!</span>
                    <span>Alterar ({changesRequestedCount})</span>
                  </button>

                  {/* Aprovado */}
                  <button
                    type="button"
                    onClick={() => setStatusFilter('aprovado')}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-1.5 border ${
                      statusFilter === 'aprovado' 
                        ? 'bg-emerald-600 text-white border-emerald-500 shadow-md shadow-emerald-600/30' 
                        : 'border-emerald-500/70 text-emerald-400 bg-emerald-950/20 hover:bg-emerald-950/40'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Aprovado ({approvedCount})</span>
                  </button>

                  {/* Enviar Mural via WhatsApp */}
                  <button
                    type="button"
                    onClick={handleSendEntireMuralWhatsApp}
                    className="px-3.5 py-1.5 rounded-full border border-emerald-500/60 text-emerald-400 bg-emerald-950/20 hover:bg-emerald-900/30 text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm hover:scale-[1.02]"
                    title="Enviar link completo do Mural para o WhatsApp do cliente"
                  >
                    <Bell className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Enviar Mural via WhatsApp</span>
                  </button>

                  {/* + Novo Projeto */}
                  <button
                    type="button"
                    onClick={() => setIsNewPostModalOpen(true)}
                    className="px-4 py-1.5 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs flex items-center gap-1.5 shadow-lg shadow-indigo-600/30 transition-all shrink-0 hover:scale-[1.02]"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Novo Projeto</span>
                  </button>
                </div>
              )}

            </div>
            )}

            {/* Posts Grid */}
            {filteredPosts.length === 0 ? (
              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-12 text-center space-y-3">
                <Layers className="w-10 h-10 text-slate-600 mx-auto" />
                <h3 className="text-slate-300 font-bold text-sm">Nenhum post encontrado para este filtro</h3>
                <p className="text-xs text-slate-500">Tente alterar o filtro de status ou criar uma nova publicação.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredPosts.map(post => (
                  <PostCard
                    key={post.id}
                    post={post}
                    currentUserRole={currentUserRole}
                    onOpenDetails={(p) => setSelectedPostForDetails(p)}
                    onQuickApprove={(id) => handleUpdatePostStatus(id, 'aprovado')}
                    onQuickRequestChange={(id) => handleUpdatePostStatus(id, 'alterar')}
                    onOpenPublicApprovalLink={(p) => setPublicApprovalPost(p)}
                    onShareWhatsApp={(p) => handleSendWhatsAppAlert(p.id, '')}
                    onDeletePost={handleDeletePost}
                    onPublishPost={(id) => handleTogglePublished(id, true)}
                  />
                ))}
              </div>
            )}

          </div>
        )}

        {/* TAB: TAREFAS DO CLIENTE */}
        {activeTab === 'tasks' && (
          !hasValidSelectedClient ? (
            <div className="bg-slate-900 border border-purple-500/40 rounded-3xl p-8 text-center space-y-3 shadow-xl">
              <Building2 className="w-10 h-10 text-purple-400 mx-auto" />
              <h3 className="text-base font-bold text-white">Nenhum cliente vinculado ao seu atendimento</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Por segurança e privacidade, você visualiza apenas as tarefas dos seus próprios clientes. Cadastre ou vincule um cliente na aba Clientes.
              </p>
              {currentUserRole !== 'cliente' && (
                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-all"
                >
                  <Plus className="w-4 h-4" />
                  <span>Ir para Clientes</span>
                </button>
              )}
            </div>
          ) : (
            <ClientTasksSection
              tasks={clientTasks}
              client={selectedClient}
              currentUserRole={currentUserRole}
              posts={clientPosts}
              onAddTask={handleAddTask}
              onUpdateTask={handleUpdateTask}
              onDeleteTask={handleDeleteTask}
              onConvertTaskToPost={handleConvertTaskToPost}
              tasksDbWarning={tasksTableMissingInSupabase}
              onManualSync={loadRemoteData}
              isSyncing={isManualSyncing}
              onOpenPostDetails={(postId) => {
                const target = clientPosts.find(p => p.id === postId) || posts.find(p => p.id === postId);
                if (target) setSelectedPostForDetails(target);
              }}
            />
          )
        )}

        {/* TAB 2: INSPIRAÇÕES & MODELOS */}
        {activeTab === 'inspirations' && (
          !hasValidSelectedClient ? (
            <div className="bg-slate-900 border border-purple-500/40 rounded-3xl p-8 text-center space-y-3 shadow-xl">
              <Building2 className="w-10 h-10 text-purple-400 mx-auto" />
              <h3 className="text-base font-bold text-white">Nenhum cliente vinculado ao seu atendimento</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Cadastre ou vincule um cliente para gerenciar inspirações e referências exclusivas.
              </p>
            </div>
          ) : (
            <InspirationSection
              inspirations={clientInspirations}
              currentUserRole={currentUserRole}
              clientProjectId={scopedClientId}
              onAddInspiration={handleAddInspiration}
              onDeleteInspiration={handleDeleteInspiration}
              onUpdateInspiration={handleUpdateInspiration}
            />
          )
        )}

        {/* TAB: ANIVERSARIANTES */}
        {activeTab === 'birthdays' && (
          !hasValidSelectedClient ? (
            <div className="bg-slate-900 border border-purple-500/40 rounded-3xl p-8 text-center space-y-3 shadow-xl">
              <Building2 className="w-10 h-10 text-purple-400 mx-auto" />
              <h3 className="text-base font-bold text-white">Nenhum cliente vinculado ao seu atendimento</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Cadastre ou vincule um cliente para acessar o módulo exclusivo de Aniversariantes.
              </p>
            </div>
          ) : (
            <BirthdaysSection
              key={scopedClientId}
              client={selectedClient}
              currentUserRole={currentUserRole}
              responsibleSm={responsibleSm}
              backgrounds={clientBdayBackgrounds}
              groups={clientBdayGroups}
              messages={clientBdayMessages}
              people={clientBdayPeople}
              auditLogs={clientBdayAuditLogs}
              invites={clientBdayInvites}
              clientSession={birthdayClientSessions[selectedClient.id] || null}
              dbStatus={birthdayDbStatus}
              onRetryDbSync={handleRetryBirthdayDbSync}
              onCreateInvite={(inv) => {
                lastLocalBirthdayMutationRef.current = Date.now();
                setBirthdayInvites(prev => [inv, ...prev]);
                void syncBirthdayItemWithAutoRetry('birthday_invites', inv.clientProjectId, () => syncBirthdayInviteToSupabase(inv));
              }}
              onRevokeInvite={(inviteId) => {
                lastLocalBirthdayMutationRef.current = Date.now();
                setBirthdayInvites(prev => prev.map(item => (item.id === inviteId ? { ...item, status: 'revogado' } : item)));
                if (hasSupabaseCredentials()) void revokeBirthdayInviteInSupabase(inviteId);
              }}
              onBirthdayActivity={() => {
                lastLocalBirthdayMutationRef.current = Date.now();
              }}
              onClientLogin={(session) =>
                setBirthdayClientSessions(prev => ({ ...prev, [selectedClient.id]: session }))
              }
              onClientLogout={() =>
                setBirthdayClientSessions(prev => {
                  const copy = { ...prev };
                  delete copy[selectedClient.id];
                  return copy;
                })
              }
              onSaveBackground={(bg) => {
                lastLocalBirthdayMutationRef.current = Date.now();
                setBirthdayBackgrounds(prev => [bg, ...prev]);
                void syncBirthdayItemWithAutoRetry('birthday_backgrounds', bg.clientProjectId, () => syncBirthdayBackgroundToSupabase(bg));
              }}
              onUpdateBackground={(bg) => {
                lastLocalBirthdayMutationRef.current = Date.now();
                setBirthdayBackgrounds(prev => prev.map(item => (item.id === bg.id ? bg : item)));
                void syncBirthdayItemWithAutoRetry('birthday_backgrounds', bg.clientProjectId, () => syncBirthdayBackgroundToSupabase(bg));
              }}
              onDeleteBackground={(bgId) => {
                lastLocalBirthdayMutationRef.current = Date.now();
                setBirthdayBackgrounds(prev => prev.filter(item => item.id !== bgId));
                if (hasSupabaseCredentials()) void deleteBirthdayBackgroundFromSupabase(bgId);
              }}
              onSaveGroup={(grp) => {
                lastLocalBirthdayMutationRef.current = Date.now();
                const scopedGrp: BirthdayGroup = { ...grp, clientProjectId: scopedClientId };
                setBirthdayGroups(prev => (prev.some(item => item.id === scopedGrp.id) ? prev : [...prev, scopedGrp]));
                void syncBirthdayItemWithAutoRetry('birthday_groups', scopedGrp.clientProjectId, () => syncBirthdayGroupToSupabase(scopedGrp));
              }}
              onUpdateGroup={(grp) => {
                lastLocalBirthdayMutationRef.current = Date.now();
                const scopedGrp: BirthdayGroup = { ...grp, clientProjectId: grp.clientProjectId || scopedClientId };
                setBirthdayGroups(prev => prev.map(item => (item.id === scopedGrp.id ? scopedGrp : item)));
                void syncBirthdayItemWithAutoRetry('birthday_groups', scopedGrp.clientProjectId, () => syncBirthdayGroupToSupabase(scopedGrp));
              }}
              onDeleteGroup={(grpId) => {
                lastLocalBirthdayMutationRef.current = Date.now();
                setBirthdayGroups(prev => prev.filter(item => item.id !== grpId));
                if (hasSupabaseCredentials()) void deleteBirthdayGroupFromSupabase(grpId);
              }}
              onSaveMessage={(msg) => {
                lastLocalBirthdayMutationRef.current = Date.now();
                setBirthdayMessages(prev => [...prev, msg]);
                void syncBirthdayItemWithAutoRetry('birthday_messages', msg.clientProjectId, () => syncBirthdayMessageToSupabase(msg));
              }}
              onUpdateMessage={(msg) => {
                lastLocalBirthdayMutationRef.current = Date.now();
                setBirthdayMessages(prev => prev.map(item => (item.id === msg.id ? msg : item)));
                void syncBirthdayItemWithAutoRetry('birthday_messages', msg.clientProjectId, () => syncBirthdayMessageToSupabase(msg));
              }}
              onDeleteMessage={(msgId) => {
                lastLocalBirthdayMutationRef.current = Date.now();
                setBirthdayMessages(prev => prev.filter(item => item.id !== msgId));
                if (hasSupabaseCredentials()) void deleteBirthdayMessageFromSupabase(msgId);
              }}
              onSavePerson={(person) => {
                lastLocalBirthdayMutationRef.current = Date.now();
                setBirthdayPeople(prev => [person, ...prev]);
                void syncBirthdayItemWithAutoRetry('birthday_people', person.clientProjectId, () => syncBirthdayPersonToSupabase(person));
              }}
              onUpdatePerson={(person) => {
                lastLocalBirthdayMutationRef.current = Date.now();
                setBirthdayPeople(prev => prev.map(item => (item.id === person.id ? person : item)));
                void syncBirthdayItemWithAutoRetry('birthday_people', person.clientProjectId, () => syncBirthdayPersonToSupabase(person));
              }}
              onDeletePerson={(personId) => {
                lastLocalBirthdayMutationRef.current = Date.now();
                setBirthdayPeople(prev => prev.filter(item => item.id !== personId));
                if (hasSupabaseCredentials()) void deleteBirthdayPersonFromSupabase(personId);
              }}
              onRecordAudit={(entry) => {
                lastLocalBirthdayMutationRef.current = Date.now();
                const fullEntry: BirthdayAuditLog = {
                  ...entry,
                  id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  clientProjectId: selectedClient.id,
                  timestamp: new Date().toISOString()
                };
                setBirthdayAuditLogs(prev => [fullEntry, ...prev]);
                void syncBirthdayItemWithAutoRetry('birthday_audit_logs', fullEntry.clientProjectId, () => syncBirthdayAuditLogToSupabase(fullEntry));
              }}
              onSendArtToMural={(postData) => {
                handleCreatePost(postData);
                setActiveTab('posts');
              }}
            />
          )
        )}

        {/* TAB 3: FECHAMENTO & RECIBO PDF (GESTOR & SOCIAL MEDIA) */}
        {activeTab === 'billing' && (currentUserRole === 'gestor' || currentUserRole === 'social_media') && (
          !hasValidSelectedClient ? (
            <div className="bg-slate-900 border border-purple-500/40 rounded-3xl p-8 text-center space-y-3 shadow-xl">
              <Building2 className="w-10 h-10 text-purple-400 mx-auto" />
              <h3 className="text-base font-bold text-white">Nenhum cliente vinculado ao seu atendimento</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Cadastre ou vincule um cliente para emitir recibos e acompanhar o fechamento financeiro.
              </p>
            </div>
          ) : (
            <ReceiptGenerator
              receipts={receipts}
              selectedClient={selectedClient}
              currentUserRole={currentUserRole}
              feePerPost={feePerPost}
              socialMedias={socialMedias}
              posts={clientPosts}
              approvalRecords={approvalRecords}
              activeSocialMediaId={activeSocialMediaId}
              onSaveReceipt={handleSaveReceipt}
              onSendWhatsAppReceipt={handleSendWhatsAppReceipt}
              onAddSaasProof={handleAddSaasProof}
            />
          )
        )}

        {/* TAB 4: MÉTRICAS META / GOOGLE ANALYTICS (Oculto para Cliente) */}
        {activeTab === 'metrics' && currentUserRole !== 'cliente' && (
          !hasValidSelectedClient ? (
            <div className="bg-slate-900 border border-purple-500/40 rounded-3xl p-8 text-center space-y-3 shadow-xl">
              <Building2 className="w-10 h-10 text-purple-400 mx-auto" />
              <h3 className="text-base font-bold text-white">Nenhum cliente vinculado ao seu atendimento</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Cadastre ou vincule um cliente para visualizar os indicadores de desempenho.
              </p>
            </div>
          ) : (
            <MetricsDashboard
              client={selectedClient}
              metrics={MOCK_METRICS}
              channels={MOCK_CHANNELS}
              currentUserRole={currentUserRole}
              onChangeMetricsAccess={handleChangeMetricsAccess}
              posts={clientPosts}
            />
          )
        )}

        {/* TAB 5: CLIENTES & EQUIPE */}
        {activeTab === 'settings' && (currentUserRole === 'gestor' || currentUserRole === 'social_media') && (
          <ClientSettings
            client={selectedClient}
            clients={userAccessibleClients}
            onSelectClient={setSelectedClientId}
            currentUserRole={currentUserRole}
            onUpdateClient={handleUpdateClient}
            onAddClient={handleAddClient}
            onDeleteClient={handleDeleteClient}
            socialMedias={socialMedias}
            onAddSocialMedia={handleAddSocialMedia}
            onUpdateSocialMedia={handleUpdateSocialMedia}
            onDeleteSocialMedia={handleDeleteSocialMedia}
            activeSocialMediaId={activeSocialMediaId}
          />
        )}

        {/* TAB 6: PAINEL ADMIN SAAS (R$ 0,50/POST EDITÁVEL) - SIGILOSO EXCLUSIVO GESTOR */}
        {activeTab === 'admin' && currentUserRole === 'gestor' && (
          <AdminSaaSDashboard
            clients={clients}
            posts={posts}
            receipts={receipts}
            socialMedias={socialMedias}
            saasProofs={saasProofs}
            approvalRecords={approvalRecords}
            onAddSocialMedia={handleAddSocialMedia}
            onUpdateSocialMedia={handleUpdateSocialMedia}
            onDeleteSocialMedia={handleDeleteSocialMedia}
            onToggleBlockSocialMedia={handleToggleBlockSocialMedia}
            onUpdateSocialMediaFee={handleUpdateSocialMediaFee}
            onToggleBlockClient={handleToggleBlockClient}
            onAddClient={handleAddClient}
            onUpdateClient={handleUpdateClient}
            onDeleteClient={handleDeleteClient}
            feePerPost={feePerPost}
            onUpdateFeePerPost={(newFee) => setFeePerPost(newFee)}
            onAddSaasProof={handleAddSaasProof}
            onUpdateSaasProofStatus={handleUpdateSaasProofStatus}
            onNavigateTab={(tab) => setActiveTab(tab)}
          />
        )}

        {/* TAB 7: LIVRO DO PROJETO & HISTÓRICO VIVO DO CHAT (EXCLUSIVO GESTOR) */}
        {activeTab === 'book' && currentUserRole === 'gestor' && (
          <ProjectBookView />
        )}

        {/* TAB 8: ANÁLISE DE MERCADO & EXCEL (EXCLUSIVO GESTOR) */}
        {activeTab === 'market' && currentUserRole === 'gestor' && (
          <MarketAnalysisView />
        )}

      </main>

      {/* FOOTER */}
      <Footer />

      {/* MODALS */}
      {(() => {
        const detailPostClient = selectedPostForDetails
          ? (clients.find(c => c.id === selectedPostForDetails.clientProjectId) || selectedClient)
          : selectedClient;
        const detailPostSm = selectedPostForDetails
          ? (socialMedias.find(sm => sm.id === (selectedPostForDetails.socialMediaAuthorId || detailPostClient?.assignedSocialMediaId)) || responsibleSm)
          : responsibleSm;
        return (
          <PostDetailModal
            post={selectedPostForDetails}
            isOpen={!!selectedPostForDetails}
            onClose={() => setSelectedPostForDetails(null)}
            currentUserRole={currentUserRole}
            inspirations={clientInspirations}
            clientName={detailPostClient?.name}
            clientContactName={detailPostClient?.contactName}
            socialMediaName={detailPostSm?.name}
            onUpdateStatus={handleUpdatePostStatus}
            onUpdateSocialNetworks={handleUpdatePostSocialNetworks}
            onTogglePublished={handleTogglePublished}
            onConfirmPreviewCleanup={handleConfirmPreviewCleanup}
            onAddComment={handleAddComment}
            onSendWhatsAppAlert={handleSendWhatsAppAlert}
            onOpenPublicApprovalLink={(p) => setPublicApprovalPost(p)}
            onRenewToken={handleRenewToken}
            onUpdatePostFields={handleUpdatePostFields}
            onDeletePost={handleDeletePost}
          />
        );
      })()}

      {(() => {
        const approvalClient = publicApprovalPost
          ? (clients.find(c => c.id === publicApprovalPost.clientProjectId) || selectedClient)
          : selectedClient;
        const approvalSm = socialMedias.find(sm => sm.id === (publicApprovalPost?.socialMediaAuthorId || approvalClient?.assignedSocialMediaId || responsibleSm?.id));
        return (
          <ApprovalPublicModal
            post={publicApprovalPost}
            client={approvalClient}
            authorSocialMedia={approvalSm}
            isOpen={!!publicApprovalPost}
            onClose={() => setPublicApprovalPost(null)}
            onApprove={(postId) => handleUpdatePostStatus(postId, 'aprovado')}
            onRequestChange={(postId, text, metadata) => {
              handleUpdatePostStatus(postId, 'alterar');
              handleAddComment(postId, `[Instrução de Ajuste]: ${text}`, metadata);
            }}
            onAddComment={handleAddComment}
            onRenewToken={handleRenewToken}
          />
        );
      })()}

      <NewPostModal
        isOpen={isNewPostModalOpen && Boolean(scopedClientId)}
        onClose={() => {
          setIsNewPostModalOpen(false);
          setConvertingTask(null);
        }}
        clientProjectId={scopedClientId}
        inspirations={clientInspirations}
        onCreatePost={handleCreatePost}
        initialTitle={convertingTask?.title || ''}
        initialCaption={convertingTask?.description ? `Briefing da Solicitação do Cliente: ${convertingTask.description}\n\n` : ''}
        initialLinkedTaskId={convertingTask?.id}
      />

      {(() => {
        const defaultPreviewPost = clientPosts.find(p => p.status === 'rascunho') || clientPosts[0];
        return (
          <WhatsAppNotificationModal
            isOpen={isWhatsAppModalOpen}
            onClose={() => setIsWhatsAppModalOpen(false)}
            selectedClient={selectedClient}
            notificationHistory={notificationHistory}
            onTriggerNotification={(payload) => setNotificationHistory([payload, ...notificationHistory])}
            approvalToken={defaultPreviewPost?.approvalToken}
            defaultPostTitle={defaultPreviewPost?.title}
            defaultPostCaption={defaultPreviewPost?.caption}
            defaultPostMediaUrl={defaultPreviewPost?.mediaUrl}
            defaultPostMediaType={defaultPreviewPost?.mediaType}
            defaultPostSocialNetworks={defaultPreviewPost?.socialNetworks}
          />
        );
      })()}

      <StorageDriveModal
        isOpen={isDriveModalOpen}
        onClose={() => setIsDriveModalOpen(false)}
        client={selectedClient}
        onUpdateClient={handleUpdateClient}
      />

      {/* Modal com Card de Dados Cadastrados do Cliente */}
      <ClientDetailsCardModal
        client={selectedClient}
        isOpen={isClientCardOpen}
        onClose={() => setIsClientCardOpen(false)}
        currentUserRole={currentUserRole}
        socialMedias={socialMedias}
        onEditClient={(c) => {
          setSelectedClientId(c.id);
          setActiveTab('settings');
        }}
      />

    </div>
  );
}

