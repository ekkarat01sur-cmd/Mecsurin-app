import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckSquare,
  ClipboardCheck,
  FilePlus2,
  Layers,
  Lock,
  MapPin,
  Pencil,
  Plus,
  QrCode,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  BuiltInGradeTarget,
  CourseGradingConfig,
  CourseWeightConfig,
  CustomEvaluationFormDef,
  CustomEvaluationItem,
  CustomGradeGroup,
  EvaluationFormType,
  TqfDomainCategory,
  UserRole,
} from '../types/medicalSchool';
import {
  BUILT_IN_GRADE_BUCKETS,
  FORM_DEFAULT_GRADE_TARGET,
  FORM_METADATA,
  getAllCourseTopicCatalog,
  getAllMergedFormItemIds,
  getCustomFormTopicCatalog,
  getMergedFormCatalogItems,
  MergedFormCatalogItem,
} from '../data/evaluationFormsSchema';
import {
  applyTqf3StandardPresetToCourse,
  TQF_DOMAIN_LABELS,
} from '../data/tqf3Presets';
import { getTotalConfiguredWeight, resolveTopicGradeTarget } from '../utils/gradeEvaluation';
import { Tqf3WeightTableCard } from './Tqf3WeightTableCard';
import { EvaluationPaperFormExportModal } from './EvaluationPaperFormExportModal';

interface CourseEvaluationConfigPanelProps {
  role: UserRole;
  assignedCourseCodes?: string[];
  authenticatedDisplayName?: string;
  configs: CourseGradingConfig[];
  onUpdateConfig: (updated: CourseGradingConfig) => void;
  onNotify?: (msg: string) => void;
}

const ALL_FORM_TYPES: EvaluationFormType[] = [
  'form_a',
  'form_b',
  'form_c',
  'well_baby',
  'form_e',
];

function isBuiltInFormType(formId: string): formId is EvaluationFormType {
  return ALL_FORM_TYPES.includes(formId as EvaluationFormType);
}

interface TopicDraftRow {
  tempId: string;
  label: string;
  section: string;
  maxScore: number;
  allowNa: boolean;
  targetBucket: string; // '' means form default
}

function createEmptyTopicDraft(defaultMaxScore = 10, targetBucket = ''): TopicDraftRow {
  return {
    tempId: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    label: '',
    section: '',
    maxScore: defaultMaxScore,
    allowNa: true,
    targetBucket,
  };
}

export function CourseEvaluationConfigPanel({
  role,
  assignedCourseCodes,
  authenticatedDisplayName,
  configs,
  onUpdateConfig,
  onNotify,
}: CourseEvaluationConfigPanelProps) {
  const manageableCourses = useMemo(() => {
    if (role === 'course_officer' && assignedCourseCodes && assignedCourseCodes.length > 0) {
      return configs.filter((c) => assignedCourseCodes.includes(c.courseCode));
    }
    return configs;
  }, [role, assignedCourseCodes, configs]);

  const [selectedCourseCode, setSelectedCourseCode] = useState(
    manageableCourses[0]?.courseCode ?? configs[0]?.courseCode ?? 'SUR-PED-502'
  );
  const [expandedForm, setExpandedForm] = useState<string>('form_a');
  const [paperExportOpen, setPaperExportOpen] = useState(false);
  const [newSubrotation, setNewSubrotation] = useState('');

  // Custom Evaluation Form builder state
  const [showNewFormModal, setShowNewFormModal] = useState(false);
  const [newFormShortName, setNewFormShortName] = useState('');
  const [newFormFullName, setNewFormFullName] = useState('');
  const [newFormDesc, setNewFormDesc] = useState('');
  const [newFormScoringMode, setNewFormScoringMode] = useState<'numeric' | 'rubric_10'>('numeric');
  const [newFormDefaultTarget, setNewFormDefaultTarget] = useState<string>('formA');
  const [newFormTopicRows, setNewFormTopicRows] = useState<TopicDraftRow[]>([
    createEmptyTopicDraft(10, ''),
    createEmptyTopicDraft(10, ''),
  ]);

  // Inline edit state for Custom Form metadata
  const [editingCustomFormId, setEditingCustomFormId] = useState<string | null>(null);
  const [editFormShortName, setEditFormShortName] = useState('');
  const [editFormFullName, setEditFormFullName] = useState('');
  const [editFormDesc, setEditFormDesc] = useState('');
  const [editFormScoringMode, setEditFormScoringMode] = useState<'numeric' | 'rubric_10'>('numeric');
  const [editFormDefaultTarget, setEditFormDefaultTarget] = useState<string>('formA');

  // Batch multi-topic add state for selected form (Section 2)
  const [topicDrafts, setTopicDrafts] = useState<TopicDraftRow[]>([
    createEmptyTopicDraft(10, ''),
  ]);
  const [bulkTopicText, setBulkTopicText] = useState('');
  const [showBulkPaste, setShowBulkPaste] = useState(false);

  // Inline edit state for existing custom topic item
  const [editingTopicKey, setEditingTopicKey] = useState<string | null>(null);
  const [editTopicLabel, setEditTopicLabel] = useState('');
  const [editTopicSection, setEditTopicSection] = useState('');
  const [editTopicMaxScore, setEditTopicMaxScore] = useState<number>(10);
  const [editTopicAllowNa, setEditTopicAllowNa] = useState<boolean>(true);

  // New Combined Grade Group / Weight Criterion builder state (with มคอ. 3 fields)
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupWeight, setNewGroupWeight] = useState<number>(10);
  const [newGroupDesc, setNewGroupDesc] = useState('');
  const [newGroupDomain, setNewGroupDomain] = useState<TqfDomainCategory>('skill');
  const [newGroupSubGroup, setNewGroupSubGroup] = useState('workplace based assessment');
  const [newGroupMethod, setNewGroupMethod] = useState('ประเมินการปฏิบัติงาน');
  const [newGroupInstrument, setNewGroupInstrument] = useState('แบบประเมิน');
  const [newGroupPassingCriterion, setNewGroupPassingCriterion] = useState('60%');
  const [newGroupMinPassPercent, setNewGroupMinPassPercent] = useState<string>('60');
  const [newGroupSelectedTopics, setNewGroupSelectedTopics] = useState<string[]>([]);
  const [editingGroupTopicsId, setEditingGroupTopicsId] = useState<string | null>(null);
  const [presetAppliedNote, setPresetAppliedNote] = useState<string | null>(null);

  useEffect(() => {
    if (
      manageableCourses.length > 0 &&
      !manageableCourses.some((c) => c.courseCode === selectedCourseCode)
    ) {
      setSelectedCourseCode(manageableCourses[0].courseCode);
    }
  }, [manageableCourses, selectedCourseCode]);

  const config =
    configs.find((c) => c.courseCode === selectedCourseCode) ?? configs[0];

  const customForms = config.customForms ?? [];
  const customGradeGroups = config.customGradeGroups ?? [];

  const isCourseOfficerScoped =
    role === 'course_officer' &&
    Boolean(assignedCourseCodes && assignedCourseCodes.length > 0);
  const canEditSelectedCourse =
    role === 'admin' ||
    role === 'faculty' ||
    (role === 'course_officer' &&
      (!assignedCourseCodes ||
        assignedCourseCodes.length === 0 ||
        assignedCourseCodes.includes(config.courseCode)));

  // Keep expandedForm valid when switching courses or deleting a custom form
  useEffect(() => {
    const isValidBuiltIn = isBuiltInFormType(expandedForm);
    const isValidCustom = customForms.some((cf) => cf.id === expandedForm);
    if (!isValidBuiltIn && !isValidCustom) {
      setExpandedForm(config.enabledForms[0] ?? customForms[0]?.id ?? 'form_a');
    }
  }, [config.courseCode, config.enabledForms, customForms, expandedForm]);

  const activeCustomForm = !isBuiltInFormType(expandedForm)
    ? customForms.find((cf) => cf.id === expandedForm) ?? null
    : null;

  const defaultMaxScoreForExpanded = useMemo(() => {
    if (expandedForm === 'well_baby') return 4;
    if (expandedForm === 'form_e') return 5;
    return 10;
  }, [expandedForm]);

  // Reset draft row defaults when switching expandedForm
  useEffect(() => {
    setTopicDrafts([createEmptyTopicDraft(defaultMaxScoreForExpanded, '')]);
    setEditingTopicKey(null);
    setShowBulkPaste(false);
    setBulkTopicText('');
  }, [expandedForm, defaultMaxScoreForExpanded]);

  const getBucketWeightPercent = (bucketId: string): number => {
    if (bucketId in config.weights) {
      return config.weights[bucketId as BuiltInGradeTarget];
    }
    const grp = customGradeGroups.find((g) => g.id === bucketId);
    return grp?.weightPercent ?? 0;
  };

  const getDefaultTargetForForm = (formId: string): string => {
    if (isBuiltInFormType(formId)) {
      return FORM_DEFAULT_GRADE_TARGET[formId];
    }
    const cf = customForms.find((f) => f.id === formId);
    return cf?.defaultGradeTarget ?? 'formA';
  };

  // Helper to toggle Built-in Form Enabled
  const toggleFormEnabled = (formType: EvaluationFormType) => {
    if (!canEditSelectedCourse) return;
    const isEnabled = config.enabledForms.includes(formType);
    const activeCustomCount = customForms.filter((f) => f.isActive !== false).length;
    if (isEnabled && config.enabledForms.length + activeCustomCount <= 1) {
      return;
    }
    const nextForms = isEnabled
      ? config.enabledForms.filter((f) => f !== formType)
      : [...config.enabledForms, formType];

    const existingItems = config.enabledItems?.[formType] ?? [];
    const nextItemsForForm =
      !isEnabled && existingItems.length === 0
        ? getAllMergedFormItemIds(formType, config)
        : existingItems;

    onUpdateConfig({
      ...config,
      enabledForms: nextForms,
      enabledItems: {
        ...config.enabledItems,
        [formType]: nextItemsForForm,
      },
    });
    if (!isEnabled) {
      setExpandedForm(formType);
    }
  };

  // Custom Form CRUD handlers
  const handleCreateCustomForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditSelectedCourse) return;
    const shortClean = newFormShortName.trim();
    if (!shortClean) return;

    const formId = `cform-${Date.now()}`;
    const fullClean = newFormFullName.trim() || shortClean;
    const defaultTarget = newFormDefaultTarget || 'formA';

    const validDrafts = newFormTopicRows.filter((r) => r.label.trim().length > 0);
    const ts = Date.now();
    const createdItems: CustomEvaluationItem[] = [];
    const nextMapping = { ...(config.itemGradeMapping ?? {}) };
    const groupAdds: Record<string, string[]> = {};

    validDrafts.forEach((row, idx) => {
      const itemId = `cfitem-${ts}-${idx}`;
      const maxVal =
        newFormScoringMode === 'rubric_10'
          ? 10
          : Math.max(1, Math.min(100, Math.round(row.maxScore) || 10));
      createdItems.push({
        id: itemId,
        formType: formId,
        label: row.label.trim(),
        section: row.section.trim() || undefined,
        maxScore: maxVal,
        allowNa: newFormScoringMode === 'rubric_10' ? row.allowNa : false,
        createdBy: authenticatedDisplayName || role,
      });

      const chosenTarget = row.targetBucket || defaultTarget;
      const topicKey = `${formId}:${itemId}`;
      if (chosenTarget !== defaultTarget) {
        nextMapping[topicKey] = chosenTarget;
      }
      if (customGradeGroups.some((g) => g.id === chosenTarget)) {
        groupAdds[chosenTarget] = [...(groupAdds[chosenTarget] ?? []), topicKey];
      }
    });

    const newCustomForm: CustomEvaluationFormDef = {
      id: formId,
      shortName: shortClean,
      fullName: fullClean,
      description: newFormDesc.trim() || undefined,
      scoringMode: newFormScoringMode,
      defaultGradeTarget: defaultTarget,
      items: createdItems,
      enabledItemIds: createdItems.map((i) => i.id),
      isActive: true,
      createdBy: authenticatedDisplayName || role,
    };

    const nextGroups = customGradeGroups.map((grp) => {
      const additions = groupAdds[grp.id];
      if (!additions || additions.length === 0) return grp;
      return {
        ...grp,
        includedItemIds: Array.from(new Set([...grp.includedItemIds, ...additions])),
      };
    });

    onUpdateConfig({
      ...config,
      customForms: [...customForms, newCustomForm],
      itemGradeMapping: nextMapping,
      customGradeGroups: nextGroups,
    });

    setExpandedForm(formId);
    setShowNewFormModal(false);
    setNewFormShortName('');
    setNewFormFullName('');
    setNewFormDesc('');
    setNewFormScoringMode('numeric');
    setNewFormDefaultTarget('formA');
    setNewFormTopicRows([
      createEmptyTopicDraft(10, ''),
      createEmptyTopicDraft(10, ''),
    ]);
  };

  const toggleCustomFormActive = (formId: string) => {
    if (!canEditSelectedCourse) return;
    const target = customForms.find((f) => f.id === formId);
    if (!target) return;
    const activeCustomCount = customForms.filter((f) => f.isActive !== false).length;
    if (target.isActive !== false && config.enabledForms.length + activeCustomCount <= 1) {
      return;
    }
    const nextForms = customForms.map((cf) =>
      cf.id === formId ? { ...cf, isActive: cf.isActive === false } : cf
    );
    onUpdateConfig({ ...config, customForms: nextForms });
    if (target.isActive === false) {
      setExpandedForm(formId);
    }
  };

  const startEditingCustomForm = (cf: CustomEvaluationFormDef) => {
    setEditingCustomFormId(cf.id);
    setEditFormShortName(cf.shortName);
    setEditFormFullName(cf.fullName);
    setEditFormDesc(cf.description ?? '');
    setEditFormScoringMode(cf.scoringMode);
    setEditFormDefaultTarget(cf.defaultGradeTarget);
  };

  const handleSaveCustomFormEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditSelectedCourse || !editingCustomFormId) return;
    const shortClean = editFormShortName.trim();
    if (!shortClean) return;

    const nextForms = customForms.map((cf) =>
      cf.id === editingCustomFormId
        ? {
            ...cf,
            shortName: shortClean,
            fullName: editFormFullName.trim() || shortClean,
            description: editFormDesc.trim() || undefined,
            scoringMode: editFormScoringMode,
            defaultGradeTarget: editFormDefaultTarget,
          }
        : cf
    );

    onUpdateConfig({ ...config, customForms: nextForms });
    setEditingCustomFormId(null);
  };

  const handleDeleteCustomForm = (formId: string) => {
    if (!canEditSelectedCourse) return;
    const prefix = `${formId}:`;
    const nextForms = customForms.filter((cf) => cf.id !== formId);
    const nextMapping = { ...(config.itemGradeMapping ?? {}) };
    Object.keys(nextMapping).forEach((tk) => {
      if (tk.startsWith(prefix)) delete nextMapping[tk];
    });
    const nextGroups = customGradeGroups.map((grp) => ({
      ...grp,
      includedItemIds: grp.includedItemIds.filter((tk) => !tk.startsWith(prefix)),
    }));
    onUpdateConfig({
      ...config,
      customForms: nextForms,
      itemGradeMapping: nextMapping,
      customGradeGroups: nextGroups,
    });
    if (editingCustomFormId === formId) {
      setEditingCustomFormId(null);
    }
  };

  const handleCustomFormDefaultTargetChange = (formId: string, nextTarget: string) => {
    if (!canEditSelectedCourse) return;
    const nextForms = customForms.map((cf) =>
      cf.id === formId ? { ...cf, defaultGradeTarget: nextTarget } : cf
    );
    onUpdateConfig({ ...config, customForms: nextForms });
  };

  // Topic toggle & select all (works for both Built-in and Custom forms)
  const toggleItemEnabled = (formId: string, itemId: string) => {
    if (!canEditSelectedCourse) return;
    if (isBuiltInFormType(formId)) {
      const current = config.enabledItems?.[formId] ?? getAllMergedFormItemIds(formId, config);
      const exists = current.includes(itemId);
      if (exists && current.length <= 1) return;
      const next = exists ? current.filter((id) => id !== itemId) : [...current, itemId];
      onUpdateConfig({
        ...config,
        enabledItems: {
          ...config.enabledItems,
          [formId]: next,
        },
      });
    } else {
      const cf = customForms.find((f) => f.id === formId);
      if (!cf) return;
      const current = cf.enabledItemIds ?? cf.items.map((i) => i.id);
      const exists = current.includes(itemId);
      if (exists && current.length <= 1) return;
      const next = exists ? current.filter((id) => id !== itemId) : [...current, itemId];
      onUpdateConfig({
        ...config,
        customForms: customForms.map((f) =>
          f.id === formId ? { ...f, enabledItemIds: next } : f
        ),
      });
    }
  };

  const handleSelectAllItems = (formId: string) => {
    if (!canEditSelectedCourse) return;
    if (isBuiltInFormType(formId)) {
      onUpdateConfig({
        ...config,
        enabledItems: {
          ...config.enabledItems,
          [formId]: getAllMergedFormItemIds(formId, config),
        },
      });
    } else {
      const cf = customForms.find((f) => f.id === formId);
      if (!cf) return;
      onUpdateConfig({
        ...config,
        customForms: customForms.map((f) =>
          f.id === formId ? { ...f, enabledItemIds: f.items.map((i) => i.id) } : f
        ),
      });
    }
  };

  // Batch Multi-Topic Add Handler (Section 2)
  const handleAddBatchTopics = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditSelectedCourse) return;

    const validRows = topicDrafts.filter((r) => r.label.trim().length > 0);
    if (validRows.length === 0) return;

    const isRubricForm =
      expandedForm === 'form_a' ||
      expandedForm === 'form_c' ||
      activeCustomForm?.scoringMode === 'rubric_10';
    const defaultTarget = getDefaultTargetForForm(expandedForm);
    const ts = Date.now();

    const newItems: CustomEvaluationItem[] = [];
    const nextMapping = { ...(config.itemGradeMapping ?? {}) };
    const groupAdds: Record<string, string[]> = {};

    validRows.forEach((row, idx) => {
      const itemId = `custom-${expandedForm}-${ts}-${idx}`;
      newItems.push({
        id: itemId,
        formType: expandedForm,
        label: row.label.trim(),
        section: row.section.trim() || undefined,
        maxScore: isRubricForm
          ? 10
          : Math.max(1, Math.min(100, Math.round(row.maxScore) || 10)),
        allowNa: isRubricForm ? row.allowNa : false,
        createdBy: authenticatedDisplayName || role,
      });

      const chosenTarget = row.targetBucket || defaultTarget;
      const topicKey = `${expandedForm}:${itemId}`;
      if (chosenTarget !== defaultTarget) {
        nextMapping[topicKey] = chosenTarget;
      }
      if (customGradeGroups.some((g) => g.id === chosenTarget)) {
        groupAdds[chosenTarget] = [...(groupAdds[chosenTarget] ?? []), topicKey];
      }
    });

    const nextGroups = customGradeGroups.map((grp) => {
      const additions = groupAdds[grp.id];
      if (!additions || additions.length === 0) return grp;
      return {
        ...grp,
        includedItemIds: Array.from(new Set([...grp.includedItemIds, ...additions])),
      };
    });

    if (isBuiltInFormType(expandedForm)) {
      const existingCustom = config.customItems?.[expandedForm] ?? [];
      const existingEnabled =
        config.enabledItems?.[expandedForm] ?? getAllMergedFormItemIds(expandedForm, config);
      onUpdateConfig({
        ...config,
        customItems: {
          ...(config.customItems ?? {}),
          [expandedForm]: [...existingCustom, ...newItems],
        },
        enabledItems: {
          ...config.enabledItems,
          [expandedForm]: [...existingEnabled, ...newItems.map((i) => i.id)],
        },
        itemGradeMapping: nextMapping,
        customGradeGroups: nextGroups,
      });
    } else if (activeCustomForm) {
      const existingEnabled =
        activeCustomForm.enabledItemIds ?? activeCustomForm.items.map((i) => i.id);
      onUpdateConfig({
        ...config,
        customForms: customForms.map((cf) =>
          cf.id === activeCustomForm.id
            ? {
                ...cf,
                items: [...cf.items, ...newItems],
                enabledItemIds: [...existingEnabled, ...newItems.map((i) => i.id)],
              }
            : cf
        ),
        itemGradeMapping: nextMapping,
        customGradeGroups: nextGroups,
      });
    }

    setTopicDrafts([createEmptyTopicDraft(defaultMaxScoreForExpanded, '')]);
  };

  const handleImportBulkLines = () => {
    const lines = bulkTopicText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;
    const rows = lines.map((line) => ({
      ...createEmptyTopicDraft(defaultMaxScoreForExpanded, ''),
      label: line,
    }));
    setTopicDrafts((prev) => {
      const nonEmpty = prev.filter((r) => r.label.trim().length > 0);
      return [...nonEmpty, ...rows];
    });
    setBulkTopicText('');
    setShowBulkPaste(false);
  };

  // Inline Edit & Delete Custom Topic
  const startEditingTopic = (item: MergedFormCatalogItem) => {
    setEditingTopicKey(item.topicKey);
    setEditTopicLabel(item.label);
    setEditTopicSection(
      item.section &&
        item.section !== 'หัวข้อเพิ่มเติมประจำรายวิชา' &&
        item.section !== 'หัวข้อประเมินแบบฟอร์มเฉพาะรายวิชา'
        ? item.section
        : ''
    );
    setEditTopicMaxScore(item.maxScore);
    setEditTopicAllowNa(Boolean(item.allowNa));
  };

  const handleSaveEditedTopic = (formId: string, itemId: string) => {
    if (!canEditSelectedCourse) return;
    const cleanLabel = editTopicLabel.trim();
    if (!cleanLabel) return;
    const isRubricForm =
      formId === 'form_a' ||
      formId === 'form_c' ||
      activeCustomForm?.scoringMode === 'rubric_10';
    const nextMax = isRubricForm
      ? 10
      : Math.max(1, Math.min(100, Math.round(editTopicMaxScore) || 10));

    if (isBuiltInFormType(formId)) {
      const nextList = (config.customItems?.[formId] ?? []).map((it) =>
        it.id === itemId
          ? {
              ...it,
              label: cleanLabel,
              section: editTopicSection.trim() || undefined,
              maxScore: nextMax,
              allowNa: isRubricForm ? editTopicAllowNa : false,
            }
          : it
      );
      onUpdateConfig({
        ...config,
        customItems: {
          ...(config.customItems ?? {}),
          [formId]: nextList,
        },
      });
    } else {
      onUpdateConfig({
        ...config,
        customForms: customForms.map((cf) =>
          cf.id === formId
            ? {
                ...cf,
                items: cf.items.map((it) =>
                  it.id === itemId
                    ? {
                        ...it,
                        label: cleanLabel,
                        section: editTopicSection.trim() || undefined,
                        maxScore: nextMax,
                        allowNa: isRubricForm ? editTopicAllowNa : false,
                      }
                    : it
                ),
              }
            : cf
        ),
      });
    }
    setEditingTopicKey(null);
  };

  const handleDeleteCustomTopic = (formId: string, itemId: string) => {
    if (!canEditSelectedCourse) return;
    const topicKey = `${formId}:${itemId}`;
    const nextMapping = { ...(config.itemGradeMapping ?? {}) };
    delete nextMapping[topicKey];

    const nextGroups = customGradeGroups.map((grp) => ({
      ...grp,
      includedItemIds: grp.includedItemIds.filter((id) => id !== topicKey),
    }));

    if (isBuiltInFormType(formId)) {
      const nextCustomList = (config.customItems?.[formId] ?? []).filter((i) => i.id !== itemId);
      const nextEnabled = (config.enabledItems?.[formId] ?? []).filter((id) => id !== itemId);
      const mergedCustom = { ...(config.customItems ?? {}), [formId]: nextCustomList };

      onUpdateConfig({
        ...config,
        customItems: mergedCustom,
        enabledItems: {
          ...config.enabledItems,
          [formId]:
            nextEnabled.length > 0
              ? nextEnabled
              : getAllMergedFormItemIds(formId, { customItems: mergedCustom }),
        },
        itemGradeMapping: nextMapping,
        customGradeGroups: nextGroups,
      });
    } else {
      onUpdateConfig({
        ...config,
        customForms: customForms.map((cf) => {
          if (cf.id !== formId) return cf;
          const nextItems = cf.items.filter((i) => i.id !== itemId);
          const nextEnabled = (cf.enabledItemIds ?? cf.items.map((i) => i.id)).filter(
            (id) => id !== itemId
          );
          return {
            ...cf,
            items: nextItems,
            enabledItemIds: nextEnabled,
          };
        }),
        itemGradeMapping: nextMapping,
        customGradeGroups: nextGroups,
      });
    }
  };

  const handleTopicTargetChange = (topicKey: string, nextTarget: string) => {
    if (!canEditSelectedCourse) return;
    const formPrefix = topicKey.split(':')[0];
    const defaultTarget = getDefaultTargetForForm(formPrefix);

    const nextMapping = { ...(config.itemGradeMapping ?? {}) };
    if (nextTarget === defaultTarget) {
      delete nextMapping[topicKey];
    } else {
      nextMapping[topicKey] = nextTarget;
    }

    const nextGroups = customGradeGroups.map((grp) => {
      const filtered = grp.includedItemIds.filter((id) => id !== topicKey);
      if (grp.id === nextTarget) {
        return { ...grp, includedItemIds: [...filtered, topicKey] };
      }
      return { ...grp, includedItemIds: filtered };
    });

    onUpdateConfig({
      ...config,
      itemGradeMapping: nextMapping,
      customGradeGroups: nextGroups,
    });
  };

  const handleToggleNewGroupTopic = (topicKey: string) => {
    setNewGroupSelectedTopics((prev) =>
      prev.includes(topicKey) ? prev.filter((id) => id !== topicKey) : [...prev, topicKey]
    );
  };

  const handleCreateGradeGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditSelectedCourse) return;
    const cleanName = newGroupName.trim();
    if (!cleanName) return;

    const parsedMinPass =
      newGroupMinPassPercent.trim() !== '' && !Number.isNaN(Number(newGroupMinPassPercent))
        ? Math.max(0, Math.min(100, Number(newGroupMinPassPercent)))
        : undefined;

    const groupId = `grp-${Date.now()}`;
    const newGroup: CustomGradeGroup = {
      id: groupId,
      name: cleanName,
      weightPercent: Math.max(0, Math.min(100, Number(newGroupWeight) || 0)),
      description: newGroupDesc.trim() || undefined,
      includedItemIds: [...newGroupSelectedTopics],
      domainCategory: newGroupDomain,
      subGroupLabel: newGroupSubGroup.trim() || undefined,
      assessmentMethod: newGroupMethod.trim() || 'ประเมินการปฏิบัติงาน',
      instrumentType: newGroupInstrument.trim() || 'แบบประเมิน',
      passingCriterion: newGroupPassingCriterion.trim() || (parsedMinPass ? `${parsedMinPass}%` : 'MPL'),
      minPassPercent: parsedMinPass,
    };

    const nextMapping = { ...(config.itemGradeMapping ?? {}) };
    newGroupSelectedTopics.forEach((tk) => {
      nextMapping[tk] = groupId;
    });

    const updatedExistingGroups = customGradeGroups.map((grp) => ({
      ...grp,
      includedItemIds: grp.includedItemIds.filter(
        (id) => !newGroupSelectedTopics.includes(id)
      ),
    }));

    onUpdateConfig({
      ...config,
      itemGradeMapping: nextMapping,
      customGradeGroups: [...updatedExistingGroups, newGroup],
    });

    setNewGroupName('');
    setNewGroupDesc('');
    setNewGroupWeight(10);
    setNewGroupSelectedTopics([]);
  };

  const handleApplyTqf3Preset = () => {
    if (!canEditSelectedCourse) return;
    const updated = applyTqf3StandardPresetToCourse(config);
    onUpdateConfig(updated);
    setPresetAppliedNote(
      `นำเข้าโครงสร้าง มคอ. 3 (ความรู้ 30% · ทักษะ 65% · เจตคติ 5%) ลงในวิชา ${config.courseCode} เรียบร้อยแล้ว`
    );
  };

  const handleBuiltInWeightChange = (key: keyof CourseWeightConfig, val: number) => {
    if (!canEditSelectedCourse) return;
    onUpdateConfig({
      ...config,
      weights: {
        ...config.weights,
        [key]: Math.max(0, Math.min(100, val)),
      },
    });
  };

  const handleUpdateGroupWeight = (groupId: string, weightPercent: number) => {
    if (!canEditSelectedCourse) return;
    const nextGroups = customGradeGroups.map((grp) =>
      grp.id === groupId
        ? { ...grp, weightPercent: Math.max(0, Math.min(100, weightPercent)) }
        : grp
    );
    onUpdateConfig({ ...config, customGradeGroups: nextGroups });
  };

  const handleNormalizeAllWeights = () => {
    if (!canEditSelectedCourse) return;
    const currentSum = getTotalConfiguredWeight(config);
    if (currentSum === 0) return;

    const keys = Object.keys(config.weights) as (keyof CourseWeightConfig)[];
    const totalSlots = keys.length + customGradeGroups.length;
    const scaled: Partial<CourseWeightConfig> = {};
    let running = 0;

    keys.forEach((k, idx) => {
      if (idx === totalSlots - 1) {
        scaled[k] = Math.max(0, 100 - running);
      } else {
        const nextVal = Math.round((config.weights[k] / currentSum) * 100);
        scaled[k] = nextVal;
        running += nextVal;
      }
    });

    const scaledGroups = customGradeGroups.map((grp, idx) => {
      const slotIndex = keys.length + idx;
      if (slotIndex === totalSlots - 1) {
        return { ...grp, weightPercent: Math.max(0, 100 - running) };
      }
      const nextVal = Math.round((grp.weightPercent / currentSum) * 100);
      running += nextVal;
      return { ...grp, weightPercent: nextVal };
    });

    onUpdateConfig({
      ...config,
      weights: scaled as CourseWeightConfig,
      customGradeGroups: scaledGroups,
    });
  };

  const handleToggleTopicInGroup = (groupId: string, topicKey: string) => {
    if (!canEditSelectedCourse) return;
    const targetGroup = customGradeGroups.find((g) => g.id === groupId);
    if (!targetGroup) return;
    const isCurrentlyIn = targetGroup.includedItemIds.includes(topicKey);

    const nextMapping = { ...(config.itemGradeMapping ?? {}) };
    if (isCurrentlyIn) {
      if (nextMapping[topicKey] === groupId) {
        delete nextMapping[topicKey];
      }
    } else {
      nextMapping[topicKey] = groupId;
    }

    const nextGroups = customGradeGroups.map((grp) => {
      if (grp.id === groupId) {
        return {
          ...grp,
          includedItemIds: isCurrentlyIn
            ? grp.includedItemIds.filter((id) => id !== topicKey)
            : [...grp.includedItemIds, topicKey],
        };
      }
      if (!isCurrentlyIn) {
        return {
          ...grp,
          includedItemIds: grp.includedItemIds.filter((id) => id !== topicKey),
        };
      }
      return grp;
    });

    onUpdateConfig({
      ...config,
      itemGradeMapping: nextMapping,
      customGradeGroups: nextGroups,
    });
  };

  const handleDeleteGradeGroup = (groupId: string) => {
    if (!canEditSelectedCourse) return;
    const nextMapping = { ...(config.itemGradeMapping ?? {}) };
    Object.keys(nextMapping).forEach((tk) => {
      if (nextMapping[tk] === groupId) {
        delete nextMapping[tk];
      }
    });
    const nextGroups = customGradeGroups.filter((g) => g.id !== groupId);
    onUpdateConfig({
      ...config,
      itemGradeMapping: nextMapping,
      customGradeGroups: nextGroups,
    });
    if (editingGroupTopicsId === groupId) {
      setEditingGroupTopicsId(null);
    }
  };

  const handleAddSubrotation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditSelectedCourse) return;
    const clean = newSubrotation.trim();
    if (!clean || config.subrotations.includes(clean)) return;
    onUpdateConfig({
      ...config,
      subrotations: [...config.subrotations, clean],
    });
    setNewSubrotation('');
  };

  const handleRemoveSubrotation = (label: string) => {
    if (!canEditSelectedCourse || config.subrotations.length <= 1) return;
    onUpdateConfig({
      ...config,
      subrotations: config.subrotations.filter((s) => s !== label),
    });
  };

  // Catalog items for the currently expanded form (built-in OR custom form)
  const catalogItems: MergedFormCatalogItem[] = useMemo(() => {
    if (isBuiltInFormType(expandedForm)) {
      return getMergedFormCatalogItems(expandedForm, config);
    }
    return activeCustomForm ? getCustomFormTopicCatalog(activeCustomForm) : [];
  }, [expandedForm, config, activeCustomForm]);

  const activeItemIds = useMemo(() => {
    if (isBuiltInFormType(expandedForm)) {
      return config.enabledItems?.[expandedForm] ?? getAllMergedFormItemIds(expandedForm, config);
    }
    return (
      activeCustomForm?.enabledItemIds ??
      activeCustomForm?.items.map((i) => i.id) ??
      []
    );
  }, [expandedForm, config, activeCustomForm]);

  const isExpandedFormEnabled = isBuiltInFormType(expandedForm)
    ? config.enabledForms.includes(expandedForm)
    : activeCustomForm?.isActive !== false;

  const expandedFormMeta = useMemo(() => {
    if (isBuiltInFormType(expandedForm)) {
      return {
        shortName: FORM_METADATA[expandedForm].shortName,
        fullName: FORM_METADATA[expandedForm].fullName,
        isRubric: expandedForm === 'form_a' || expandedForm === 'form_c',
      };
    }
    return {
      shortName: activeCustomForm?.shortName ?? 'แบบประเมินสร้างใหม่',
      fullName: activeCustomForm?.fullName ?? 'แบบประเมินเฉพาะรายวิชา',
      isRubric: activeCustomForm?.scoringMode === 'rubric_10',
    };
  }, [expandedForm, activeCustomForm]);

  const allCourseTopics = useMemo(() => getAllCourseTopicCatalog(config), [config]);

  const formSectionsForPicker = useMemo(() => {
    const sections: { formId: string; title: string; items: MergedFormCatalogItem[] }[] = [];
    ALL_FORM_TYPES.forEach((ft) => {
      const items = allCourseTopics.filter((t) => t.formType === ft);
      if (items.length > 0) {
        sections.push({
          formId: ft,
          title: FORM_METADATA[ft].shortName,
          items,
        });
      }
    });
    customForms
      .filter((cf) => cf.isActive !== false)
      .forEach((cf) => {
        const items = allCourseTopics.filter((t) => t.formType === cf.id);
        if (items.length > 0) {
          sections.push({
            formId: cf.id,
            title: `${cf.shortName} (ฟอร์มสร้างใหม่)`,
            items,
          });
        }
      });
    return sections;
  }, [allCourseTopics, customForms]);

  // Summarize which active topics belong to each Weight Criterion (Built-in + Custom Groups)
  const topicsByWeightCriterion = useMemo(() => {
    const map = new Map<string, MergedFormCatalogItem[]>();
    BUILT_IN_GRADE_BUCKETS.forEach((b) => map.set(b.id, []));
    customGradeGroups.forEach((g) => map.set(g.id, []));
    allCourseTopics.forEach((topic) => {
      const target = resolveTopicGradeTarget(topic.topicKey, config);
      const arr = map.get(target) ?? [];
      arr.push(topic);
      map.set(target, arr);
    });
    return map;
  }, [allCourseTopics, config, customGradeGroups]);

  const totalWeightPercent = getTotalConfiguredWeight(config);
  const activeCustomFormCount = customForms.filter((f) => f.isActive !== false).length;
  const totalFormCount = ALL_FORM_TYPES.length + customForms.length;
  const enabledFormTotalCount = config.enabledForms.length + activeCustomFormCount;

  const renderWeightBucketOptions = (defaultBucketId?: string, includeFormDefaultOption = false) => (
    <>
      {includeFormDefaultOption && (
        <option value="">ตามค่าเริ่มต้นของแบบประเมิน</option>
      )}
      <optgroup label="เกณฑ์น้ำหนักหลักของรายวิชา">
        {BUILT_IN_GRADE_BUCKETS.map((b) => {
          const pct = config.weights[b.id];
          return (
            <option key={b.id} value={b.id}>
              {defaultBucketId && b.id === defaultBucketId
                ? `${b.shortLabel} (${pct}%) — ค่าเริ่มต้น`
                : `${b.shortLabel} (${pct}%)`}
            </option>
          );
        })}
      </optgroup>
      {customGradeGroups.length > 0 && (
        <optgroup label="เกณฑ์น้ำหนักกลุ่มที่สร้างเอง">
          {customGradeGroups.map((grp) => (
            <option key={grp.id} value={grp.id}>
              {grp.name} ({grp.weightPercent}%)
              {defaultBucketId && grp.id === defaultBucketId ? ' — ค่าเริ่มต้น' : ''}
            </option>
          ))}
        </optgroup>
      )}
    </>
  );

  return (
    <div className="space-y-8">
      <section className="clinical-surface rounded-2xl p-6 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b med-soft-divider pb-5">
          <div>
            <h2 className="text-lg font-semibold med-text-deep flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5 med-text-primary" aria-hidden="true" />
              สร้างแบบประเมิน เพิ่มหลายหัวข้อ และกำหนดเกณฑ์น้ำหนักร้อยละคะแนน
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              อาจารย์แพทย์ นักวิชาการประจำวิชา และแอดมิน สามารถสร้างแบบประเมินใหม่ เพิ่มได้หลายหัวข้อในแต่ละแบบฟอร์ม และกำหนดให้แต่ละหัวข้อเข้าสู่เกณฑ์น้ำหนักร้อยละคะแนนที่ต้องการ
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            {isCourseOfficerScoped && (
              <span className="text-xs font-medium med-soft-chip px-2.5 py-1.5 border rounded-lg">
                ขอบเขตนักวิชาการประจำวิชา: {assignedCourseCodes?.join(', ')}
              </span>
            )}
            <select
              value={config.courseCode}
              onChange={(e) => setSelectedCourseCode(e.target.value)}
              aria-label="เลือกรายวิชาที่ต้องการตั้งค่าแบบประเมิน"
              className="px-3.5 py-2 text-sm font-medium bg-white border border-slate-300 rounded-lg min-h-[44px]"
            >
              {(isCourseOfficerScoped ? manageableCourses : configs).map((c) => (
                <option key={c.courseCode} value={c.courseCode}>
                  {c.courseCode} · {c.courseName}
                </option>
              ))}
            </select>
          </div>
        </div>

        {!canEditSelectedCourse && (
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex items-start gap-2.5 text-xs text-slate-700">
            <Lock className="w-4 h-4 mt-0.5 text-slate-500 shrink-0" aria-hidden="true" />
            <span>
              การแก้ไขชุดแบบประเมินและหัวข้อประเมินสงวนสิทธิ์เฉพาะ{' '}
              <span className="font-semibold text-slate-900">
                อาจารย์แพทย์ นักวิชาการประจำรายวิชา หรือ แอดมิน
              </span>{' '}
              เท่านั้น
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Form Checklist + Add Custom Form Builder + Ward/Subrotation */}
          <div className="lg:col-span-5 space-y-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  1. แบบประเมินในรายวิชา {config.courseCode}
                </h3>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    เปิด {enabledFormTotalCount}/{totalFormCount}
                  </span>
                  {canEditSelectedCourse && (
                    <button
                      type="button"
                      onClick={() => setShowNewFormModal((prev) => !prev)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold med-btn-primary rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
                      {showNewFormModal ? 'ปิดหน้าสร้างฟอร์ม' : '+ เพิ่มแบบประเมินใหม่'}
                    </button>
                  )}
                </div>
              </div>

              {/* Create New Custom Evaluation Form Panel */}
              {showNewFormModal && canEditSelectedCourse && (
                <form
                  onSubmit={handleCreateCustomForm}
                  className="p-4 rounded-xl border-2 med-border-primary med-bg-soft space-y-3.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold med-text-deep flex items-center gap-1.5">
                      <FilePlus2 className="w-4 h-4 med-text-primary" aria-hidden="true" />
                      สร้างแบบประเมินใหม่พร้อมหลายหัวข้อ ({config.courseCode})
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowNewFormModal(false)}
                      aria-label="ปิดหน้าต่างสร้างแบบประเมินใหม่"
                      className="text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        ชื่อย่อแบบประเมิน *
                      </label>
                      <input
                        type="text"
                        required
                        value={newFormShortName}
                        onChange={(e) => setNewFormShortName(e.target.value)}
                        placeholder="เช่น Case Report / Logbook Skill"
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        รูปแบบการให้คะแนน
                      </label>
                      <select
                        value={newFormScoringMode}
                        onChange={(e) =>
                          setNewFormScoringMode(e.target.value as 'numeric' | 'rubric_10')
                        }
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                      >
                        <option value="numeric">คะแนนตัวเลข (กำหนดเต็มแต่ละข้อ)</option>
                        <option value="rubric_10">Rubric ระดับ 4–10 (รองรับ N/A)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      ชื่อเต็ม / คำอธิบายแบบประเมิน
                    </label>
                    <input
                      type="text"
                      value={newFormFullName}
                      onChange={(e) => setNewFormFullName(e.target.value)}
                      placeholder="เช่น แบบประเมินการเขียนรายงานผู้ป่วยและการนำเสนอหน้าหอผู้ป่วย"
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      เกณฑ์น้ำหนักร้อยละคะแนนเริ่มต้นของแบบประเมินนี้
                    </label>
                    <select
                      value={newFormDefaultTarget}
                      onChange={(e) => setNewFormDefaultTarget(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                    >
                      {renderWeightBucketOptions(undefined, false)}
                    </select>
                  </div>

                  {/* Multi-topic rows inside the new form builder */}
                  <div className="space-y-2 pt-1 border-t med-soft-divider">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold med-text-deep">
                        หัวข้อการประเมินในฟอร์มใหม่ (เพิ่มได้หลายข้อ)
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setNewFormTopicRows((prev) => [
                            ...prev,
                            createEmptyTopicDraft(10, ''),
                          ])
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-semibold med-text-primary hover:underline cursor-pointer"
                      >
                        <Plus className="w-3 h-3" /> เพิ่มแถวหัวข้อ
                      </button>
                    </div>

                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {newFormTopicRows.map((row, idx) => (
                        <div
                          key={row.tempId}
                          className="p-2 bg-white border border-slate-200 rounded-lg space-y-1.5"
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-mono text-slate-400 w-4">
                              {idx + 1}.
                            </span>
                            <input
                              type="text"
                              value={row.label}
                              onChange={(e) =>
                                setNewFormTopicRows((prev) =>
                                  prev.map((r) =>
                                    r.tempId === row.tempId ? { ...r, label: e.target.value } : r
                                  )
                                )
                              }
                              placeholder="ชื่อหัวข้อการประเมิน..."
                              className="flex-1 px-2 py-1 text-xs border border-slate-300 rounded"
                            />
                            {newFormTopicRows.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setNewFormTopicRows((prev) =>
                                    prev.filter((r) => r.tempId !== row.tempId)
                                  )
                                }
                                aria-label="ลบแถวหัวข้อนี้"
                                className="text-slate-400 hover:text-rose-700 cursor-pointer p-0.5"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>

                          <div className="grid grid-cols-12 gap-1.5 pl-5">
                            <input
                              type="text"
                              value={row.section}
                              onChange={(e) =>
                                setNewFormTopicRows((prev) =>
                                  prev.map((r) =>
                                    r.tempId === row.tempId ? { ...r, section: e.target.value } : r
                                  )
                                )
                              }
                              placeholder="หมวดย่อย"
                              className="col-span-4 px-2 py-1 text-[11px] border border-slate-200 rounded"
                            />
                            {newFormScoringMode === 'numeric' ? (
                              <div className="col-span-3 flex items-center gap-1">
                                <span className="text-[10px] text-slate-500">เต็ม</span>
                                <input
                                  type="number"
                                  min={1}
                                  max={100}
                                  value={row.maxScore}
                                  onChange={(e) =>
                                    setNewFormTopicRows((prev) =>
                                      prev.map((r) =>
                                        r.tempId === row.tempId
                                          ? { ...r, maxScore: Number(e.target.value) }
                                          : r
                                      )
                                    )
                                  }
                                  className="w-full px-1.5 py-1 text-[11px] font-mono text-right border border-slate-200 rounded tabular-nums"
                                />
                              </div>
                            ) : (
                              <label className="col-span-3 flex items-center gap-1 text-[10px] text-slate-600 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={row.allowNa}
                                  onChange={(e) =>
                                    setNewFormTopicRows((prev) =>
                                      prev.map((r) =>
                                        r.tempId === row.tempId
                                          ? { ...r, allowNa: e.target.checked }
                                          : r
                                      )
                                    )
                                  }
                                  className="w-3 h-3 med-accent-input"
                                />
                                <span>มี N/A</span>
                              </label>
                            )}
                            <select
                              value={row.targetBucket}
                              onChange={(e) =>
                                setNewFormTopicRows((prev) =>
                                  prev.map((r) =>
                                    r.tempId === row.tempId
                                      ? { ...r, targetBucket: e.target.value }
                                      : r
                                  )
                                )
                              }
                              aria-label="เลือกเกณฑ์น้ำหนักของหัวข้อนี้"
                              className="col-span-5 px-1.5 py-1 text-[11px] border border-slate-200 rounded bg-white"
                            >
                              {renderWeightBucketOptions(newFormDefaultTarget, true)}
                            </select>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowNewFormModal(false)}
                      className="px-3 py-1.5 text-xs text-slate-600 bg-white border border-slate-300 rounded-lg cursor-pointer"
                    >
                      ยกเลิก
                    </button>
                    <button
                      type="submit"
                      disabled={!newFormShortName.trim()}
                      className="px-3.5 py-1.5 text-xs font-semibold med-btn-primary rounded-lg disabled:opacity-50 cursor-pointer"
                    >
                      บันทึกสร้างแบบประเมินใหม่
                    </button>
                  </div>
                </form>
              )}

              <div className="border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
                {/* Built-in Evaluation Forms */}
                {ALL_FORM_TYPES.map((formType) => {
                  const meta = FORM_METADATA[formType];
                  const isChecked = config.enabledForms.includes(formType);
                  const allIds = getAllMergedFormItemIds(formType, config);
                  const totalItems = allIds.length;
                  const customCount = (config.customItems?.[formType] ?? []).length;
                  const enabledCount = (config.enabledItems?.[formType] ?? allIds).length;
                  const isFocused = expandedForm === formType;
                  const defaultTarget = FORM_DEFAULT_GRADE_TARGET[formType];
                  const defaultPct = config.weights[defaultTarget];

                  return (
                    <div
                      key={formType}
                      className={`p-3.5 transition-colors flex items-start justify-between gap-3 ${
                        isFocused ? 'med-bg-soft' : 'bg-white'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <button
                          type="button"
                          disabled={!canEditSelectedCourse}
                          onClick={() => toggleFormEnabled(formType)}
                          aria-label={`เปิด/ปิด ${meta.shortName}`}
                          className="mt-0.5 med-text-primary disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed shrink-0"
                        >
                          {isChecked ? (
                            <CheckSquare className="w-4 h-4" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-400" />
                          )}
                        </button>
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => setExpandedForm(formType)}
                            className="text-left text-xs sm:text-sm font-semibold text-slate-900 med-hover-text-primary cursor-pointer"
                          >
                            {meta.shortName}
                          </button>
                          <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                            {meta.description}
                          </div>
                          <div className="text-[11px] font-mono mt-1 tabular-nums flex flex-wrap items-center gap-2">
                            {isChecked ? (
                              <span className="text-emerald-700 font-medium">
                                เปิดใช้ {enabledCount}/{totalItems} หัวข้อ
                              </span>
                            ) : (
                              <span className="text-slate-400">ไม่ได้เปิดใช้ในรายวิชานี้</span>
                            )}
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-sans text-[10px]">
                              น้ำหนักหลัก: {defaultPct}%
                            </span>
                            {customCount > 0 && (
                              <span className="med-text-deep font-sans font-semibold">
                                (+เพิ่มเอง {customCount} ข้อ)
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setExpandedForm(formType)}
                        className={`px-2.5 py-1.5 text-[11px] font-medium rounded-md border shrink-0 cursor-pointer whitespace-nowrap ${
                          isFocused
                            ? 'med-bg-deep text-white med-border-primary'
                            : 'bg-white text-slate-700 border-slate-300 med-hover-soft'
                        }`}
                      >
                        ตั้งหัวข้อ
                      </button>
                    </div>
                  );
                })}

                {/* Custom User-Created Evaluation Forms */}
                {customForms.map((cf) => {
                  const isChecked = cf.isActive !== false;
                  const totalItems = cf.items.length;
                  const enabledCount = (cf.enabledItemIds ?? cf.items.map((i) => i.id)).length;
                  const isFocused = expandedForm === cf.id;
                  const isEditingThis = editingCustomFormId === cf.id;
                  const targetBucketLabel =
                    BUILT_IN_GRADE_BUCKETS.find((b) => b.id === cf.defaultGradeTarget)?.shortLabel ??
                    customGradeGroups.find((g) => g.id === cf.defaultGradeTarget)?.name ??
                    cf.defaultGradeTarget;
                  const targetPct = getBucketWeightPercent(cf.defaultGradeTarget);

                  return (
                    <div
                      key={cf.id}
                      className={`p-3.5 transition-colors space-y-2.5 ${
                        isFocused ? 'med-bg-soft' : 'bg-white'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-3 min-w-0">
                          <button
                            type="button"
                            disabled={!canEditSelectedCourse}
                            onClick={() => toggleCustomFormActive(cf.id)}
                            aria-label={`เปิด/ปิด ${cf.shortName}`}
                            className="mt-0.5 med-text-primary disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed shrink-0"
                          >
                            {isChecked ? (
                              <CheckSquare className="w-4 h-4" />
                            ) : (
                              <Square className="w-4 h-4 text-slate-400" />
                            )}
                          </button>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setExpandedForm(cf.id)}
                                className="text-left text-xs sm:text-sm font-semibold med-text-deep med-hover-text-primary cursor-pointer"
                              >
                                {cf.shortName}
                              </button>
                              <span className="text-[10px] font-semibold med-soft-chip border px-1.5 py-0.5 rounded">
                                ฟอร์มสร้างใหม่
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                              {cf.fullName}
                            </div>
                            <div className="text-[11px] font-mono mt-1 tabular-nums flex flex-wrap items-center gap-2">
                              <span className={isChecked ? 'text-emerald-700 font-medium' : 'text-slate-400'}>
                                {isChecked ? `เปิดใช้ ${enabledCount}/${totalItems} หัวข้อ` : 'ปิดใช้งานชั่วคราว'}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-700 font-sans text-[10px]">
                                เกณฑ์เริ่มต้น: {targetBucketLabel} ({targetPct}%)
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {canEditSelectedCourse && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  isEditingThis ? setEditingCustomFormId(null) : startEditingCustomForm(cf)
                                }
                                aria-label={`แก้ไขฟอร์ม ${cf.shortName}`}
                                className="p-1.5 text-slate-400 hover:text-slate-800 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteCustomForm(cf.id)}
                                aria-label={`ลบฟอร์ม ${cf.shortName}`}
                                className="p-1.5 text-slate-400 hover:text-rose-700 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => setExpandedForm(cf.id)}
                            className={`px-2.5 py-1.5 text-[11px] font-medium rounded-md border shrink-0 cursor-pointer whitespace-nowrap ${
                              isFocused
                                ? 'med-bg-deep text-white med-border-primary'
                                : 'bg-white text-slate-700 border-slate-300 med-hover-soft'
                            }`}
                          >
                            ตั้งหัวข้อ
                          </button>
                        </div>
                      </div>

                      {isEditingThis && canEditSelectedCourse && (
                        <form
                          onSubmit={handleSaveCustomFormEdit}
                          className="p-3 bg-white border med-border-soft rounded-lg space-y-2 text-xs"
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              type="text"
                              required
                              value={editFormShortName}
                              onChange={(e) => setEditFormShortName(e.target.value)}
                              placeholder="ชื่อย่อแบบประเมิน"
                              className="px-2.5 py-1.5 border border-slate-300 rounded"
                            />
                            <select
                              value={editFormScoringMode}
                              onChange={(e) =>
                                setEditFormScoringMode(e.target.value as 'numeric' | 'rubric_10')
                              }
                              className="px-2.5 py-1.5 border border-slate-300 rounded"
                            >
                              <option value="numeric">คะแนนตัวเลข</option>
                              <option value="rubric_10">Rubric 4–10 (มี N/A)</option>
                            </select>
                          </div>
                          <input
                            type="text"
                            value={editFormFullName}
                            onChange={(e) => setEditFormFullName(e.target.value)}
                            placeholder="ชื่อเต็มแบบประเมิน"
                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                          />
                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                            <select
                              value={editFormDefaultTarget}
                              onChange={(e) => setEditFormDefaultTarget(e.target.value)}
                              className="flex-1 px-2.5 py-1.5 border border-slate-300 rounded"
                            >
                              {renderWeightBucketOptions(undefined, false)}
                            </select>
                            <div className="flex items-center gap-1.5 justify-end">
                              <button
                                type="button"
                                onClick={() => setEditingCustomFormId(null)}
                                className="px-2.5 py-1 text-slate-600 border border-slate-300 rounded cursor-pointer"
                              >
                                ยกเลิก
                              </button>
                              <button
                                type="submit"
                                className="px-3 py-1 med-btn-primary rounded font-medium cursor-pointer"
                              >
                                บันทึก
                              </button>
                            </div>
                          </div>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Ward / Sub-rotation List */}
            <div className="space-y-3 med-soft-panel rounded-xl p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold med-text-deep flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 med-text-primary" aria-hidden="true" />
                  รายชื่อ Ward / Sub-rotation ประจำวิชา
                </h3>
                <span className="text-xs text-slate-500 tabular-nums">
                  {config.subrotations.length} จุดฝึก
                </span>
              </div>

              <div className="space-y-1.5">
                {config.subrotations.map((ward) => (
                  <div
                    key={ward}
                    className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs"
                  >
                    <span className="text-slate-800 font-medium">{ward}</span>
                    {canEditSelectedCourse && config.subrotations.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveSubrotation(ward)}
                        aria-label={`ลบ ${ward}`}
                        className="text-slate-400 hover:text-rose-700 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {canEditSelectedCourse && (
                <form onSubmit={handleAddSubrotation} className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={newSubrotation}
                    onChange={(e) => setNewSubrotation(e.target.value)}
                    placeholder="เพิ่ม Ward / Sub-rotation ใหม่..."
                    className="flex-1 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium med-btn-primary rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    เพิ่ม
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Right: Topic Checklist + Multi-Topic Batch Builder + Weight Criterion Mapping */}
          <div className="lg:col-span-7 border med-border-soft rounded-xl overflow-hidden bg-white">
            <div className="px-5 py-4 med-bg-soft border-b med-soft-divider flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-mono med-text-primary font-semibold">
                  {config.courseCode} · {expandedFormMeta.shortName}
                </div>
                <h3 className="text-sm font-semibold med-text-deep mt-0.5">
                  2. จัดการหัวข้อประเมิน (เพิ่มหลายข้อ) และผูกเกณฑ์น้ำหนักร้อยละคะแนน
                </h3>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-mono text-slate-600 tabular-nums">
                  {activeItemIds.length} / {catalogItems.length} หัวข้อ
                </span>
                <button
                  type="button"
                  onClick={() => setPaperExportOpen(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium med-btn-primary rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                >
                  <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Export แบบฟอร์ม + QR</span>
                </button>
                {canEditSelectedCourse && catalogItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleSelectAllItems(expandedForm)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium med-text-deep bg-white border med-border-soft rounded-lg med-hover-soft cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    เลือกครบทุกข้อ
                  </button>
                )}
              </div>
            </div>

            {activeCustomForm && canEditSelectedCourse && (
              <div className="px-5 py-2.5 bg-white border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <span className="text-slate-600 font-medium">
                  เกณฑ์น้ำหนักร้อยละหลักของแบบประเมิน {activeCustomForm.shortName}:
                </span>
                <select
                  value={activeCustomForm.defaultGradeTarget}
                  onChange={(e) =>
                    handleCustomFormDefaultTargetChange(activeCustomForm.id, e.target.value)
                  }
                  className="px-2.5 py-1 text-xs bg-slate-50 border border-slate-300 rounded-md font-medium"
                >
                  {renderWeightBucketOptions(undefined, false)}
                </select>
              </div>
            )}

            {!isExpandedFormEnabled && (
              <div className="px-5 py-3 bg-amber-50 border-b border-amber-200 text-xs text-amber-900">
                แบบประเมิน <span className="font-semibold">{expandedFormMeta.shortName}</span> ยังไม่ได้เปิดใช้งานในรายวิชา {config.courseCode} (ติ๊กเปิดใช้งานด้านซ้ายเพื่อให้แบบฟอร์มนี้แสดงในหน้ากรอกคะแนนอาจารย์)
              </div>
            )}

            {/* Multi-Topic Batch Add Builder */}
            {canEditSelectedCourse && (
              <form
                onSubmit={handleAddBatchTopics}
                className="px-5 py-4 med-bg-soft border-b med-soft-divider space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold med-text-deep flex items-center gap-1.5">
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    เพิ่มหัวข้อการประเมินใน {expandedFormMeta.shortName} (เพิ่มพร้อมกันได้หลายหัวข้อ)
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setShowBulkPaste((prev) => !prev)}
                      className="text-[11px] font-medium med-text-primary hover:underline cursor-pointer"
                    >
                      {showBulkPaste ? 'ซ่อนวางข้อความหลายบรรทัด' : 'วางหลายบรรทัดพร้อมกัน'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setTopicDrafts((prev) => [
                          ...prev,
                          createEmptyTopicDraft(defaultMaxScoreForExpanded, ''),
                        ])
                      }
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-white border med-border-soft med-text-deep rounded-md med-hover-soft cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> เพิ่มแถวหัวข้อ
                    </button>
                  </div>
                </div>

                {showBulkPaste && (
                  <div className="p-3 bg-white border med-border-soft rounded-lg space-y-2">
                    <label className="block text-[11px] text-slate-600">
                      พิมพ์หรือวางชื่อหัวข้อประเมิน (1 บรรทัด = 1 หัวข้อ) แล้วกดนำเข้าสู่รายการด้านล่าง
                    </label>
                    <textarea
                      rows={3}
                      value={bulkTopicText}
                      onChange={(e) => setBulkTopicText(e.target.value)}
                      placeholder={'เช่น\n1. การซักประวัติผู้ป่วยเด็กเฉพาะโรค\n2. การแปลผล Lab เบื้องต้น\n3. การสื่อสารแจ้งผลแก่ผู้ปกครอง'}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowBulkPaste(false)}
                        className="px-2.5 py-1 text-[11px] text-slate-600 border border-slate-300 rounded cursor-pointer"
                      >
                        ยกเลิก
                      </button>
                      <button
                        type="button"
                        onClick={handleImportBulkLines}
                        disabled={!bulkTopicText.trim()}
                        className="px-3 py-1 text-[11px] font-semibold med-btn-primary rounded disabled:opacity-50 cursor-pointer"
                      >
                        นำเข้าสู่แถวหัวข้อ
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  {topicDrafts.map((row, idx) => (
                    <div
                      key={row.tempId}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-white/80 p-2 rounded-lg border border-slate-200/80"
                    >
                      <div className="sm:col-span-5 flex items-center gap-1.5">
                        <span className="text-[11px] font-mono text-slate-400 w-4 shrink-0">
                          {idx + 1}.
                        </span>
                        <input
                          type="text"
                          value={row.label}
                          onChange={(e) =>
                            setTopicDrafts((prev) =>
                              prev.map((r) =>
                                r.tempId === row.tempId ? { ...r, label: e.target.value } : r
                              )
                            )
                          }
                          placeholder="ชื่อหัวข้อประเมิน..."
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <input
                          type="text"
                          value={row.section}
                          onChange={(e) =>
                            setTopicDrafts((prev) =>
                              prev.map((r) =>
                                r.tempId === row.tempId ? { ...r, section: e.target.value } : r
                              )
                            )
                          }
                          placeholder="หมวดย่อย"
                          className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                        />
                      </div>
                      <div className="sm:col-span-2 flex items-center gap-1">
                        {expandedFormMeta.isRubric ? (
                          <label className="flex items-center gap-1 text-[11px] text-slate-700 whitespace-nowrap cursor-pointer">
                            <input
                              type="checkbox"
                              checked={row.allowNa}
                              onChange={(e) =>
                                setTopicDrafts((prev) =>
                                  prev.map((r) =>
                                    r.tempId === row.tempId
                                      ? { ...r, allowNa: e.target.checked }
                                      : r
                                  )
                                )
                              }
                              className="w-3.5 h-3.5 med-accent-input"
                            />
                            <span>มี N/A</span>
                          </label>
                        ) : (
                          <div className="flex items-center gap-1 w-full">
                            <span className="text-[11px] text-slate-500">เต็ม</span>
                            <input
                              type="number"
                              min={1}
                              max={100}
                              value={row.maxScore}
                              onChange={(e) =>
                                setTopicDrafts((prev) =>
                                  prev.map((r) =>
                                    r.tempId === row.tempId
                                      ? { ...r, maxScore: Number(e.target.value) }
                                      : r
                                  )
                                )
                              }
                              aria-label={`คะแนนเต็มหัวข้อแถวที่ ${idx + 1}`}
                              className="w-full px-1.5 py-1.5 text-xs font-mono text-right bg-white border border-slate-300 rounded-md tabular-nums"
                            />
                          </div>
                        )}
                      </div>
                      <div className="sm:col-span-3 flex items-center gap-1">
                        <select
                          value={row.targetBucket}
                          onChange={(e) =>
                            setTopicDrafts((prev) =>
                              prev.map((r) =>
                                r.tempId === row.tempId
                                  ? { ...r, targetBucket: e.target.value }
                                  : r
                              )
                            )
                          }
                          aria-label={`เกณฑ์น้ำหนักคะแนนของหัวข้อแถวที่ ${idx + 1}`}
                          className="w-full px-2 py-1.5 text-[11px] bg-white border border-slate-300 rounded-md"
                        >
                          {renderWeightBucketOptions(getDefaultTargetForForm(expandedForm), true)}
                        </select>
                        {topicDrafts.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setTopicDrafts((prev) =>
                                prev.filter((r) => r.tempId !== row.tempId)
                              )
                            }
                            aria-label="ลบแถวนี้"
                            className="p-1 text-slate-400 hover:text-rose-700 cursor-pointer shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="text-[11px] text-slate-500">
                    กำหนดเกณฑ์น้ำหนักร้อยละ (%) ให้แต่ละหัวข้อได้ตั้งแต่ตอนสร้าง หรือปรับภายหลังด้านล่าง
                  </span>
                  <button
                    type="submit"
                    disabled={topicDrafts.every((r) => !r.label.trim())}
                    className="px-3.5 py-2 text-xs font-semibold med-btn-primary rounded-lg disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    + บันทึกหัวข้อ ({topicDrafts.filter((r) => r.label.trim()).length} ข้อ)
                  </button>
                </div>
              </form>
            )}

            {/* Topic Items List */}
            <div className="divide-y divide-slate-200 max-h-[540px] overflow-y-auto">
              {catalogItems.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  แบบประเมินนี้ยังไม่มีหัวข้อการประเมิน — กรุณาเพิ่มหัวข้อจากช่องด้านบน
                </div>
              ) : (
                catalogItems.map((item) => {
                  const checked = activeItemIds.includes(item.id);
                  const mappedTarget = resolveTopicGradeTarget(item.topicKey, config);
                  const defaultTarget = getDefaultTargetForForm(expandedForm);
                  const isRemapped = mappedTarget !== defaultTarget;
                  const isEditingThisTopic = editingTopicKey === item.topicKey;

                  return (
                    <div
                      key={item.id}
                      className={`px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                        checked ? 'bg-white' : 'bg-slate-50/60 opacity-75'
                      }`}
                    >
                      {isEditingThisTopic ? (
                        <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                          <input
                            type="text"
                            value={editTopicLabel}
                            onChange={(e) => setEditTopicLabel(e.target.value)}
                            className="sm:col-span-6 px-2.5 py-1.5 text-xs border border-slate-300 rounded"
                          />
                          <input
                            type="text"
                            value={editTopicSection}
                            onChange={(e) => setEditTopicSection(e.target.value)}
                            placeholder="หมวดย่อย"
                            className="sm:col-span-3 px-2 py-1.5 text-xs border border-slate-300 rounded"
                          />
                          {!expandedFormMeta.isRubric ? (
                            <input
                              type="number"
                              min={1}
                              max={100}
                              value={editTopicMaxScore}
                              onChange={(e) => setEditTopicMaxScore(Number(e.target.value))}
                              className="sm:col-span-2 px-2 py-1.5 text-xs font-mono text-right border border-slate-300 rounded"
                            />
                          ) : (
                            <label className="sm:col-span-2 flex items-center gap-1 text-[11px]">
                              <input
                                type="checkbox"
                                checked={editTopicAllowNa}
                                onChange={(e) => setEditTopicAllowNa(e.target.checked)}
                              />
                              <span>N/A</span>
                            </label>
                          )}
                          <div className="sm:col-span-1 flex items-center gap-1 justify-end">
                            <button
                              type="button"
                              onClick={() => handleSaveEditedTopic(expandedForm, item.id)}
                              aria-label="บันทึกหัวข้อ"
                              className="p-1 text-emerald-700 hover:bg-emerald-50 rounded cursor-pointer"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingTopicKey(null)}
                              aria-label="ยกเลิก"
                              className="p-1 text-slate-500 hover:bg-slate-100 rounded cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <label
                            className={`flex items-start gap-3 flex-1 min-w-0 ${
                              canEditSelectedCourse ? 'cursor-pointer' : ''
                            }`}
                          >
                            <input
                              type="checkbox"
                              disabled={!canEditSelectedCourse}
                              checked={checked}
                              onChange={() => toggleItemEnabled(expandedForm, item.id)}
                              className="mt-0.5 w-4 h-4 med-accent-input shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                {item.section && (
                                  <span className="text-[11px] font-medium text-slate-500">
                                    {item.section}
                                  </span>
                                )}
                                {item.isCustom && (
                                  <span className="text-[11px] font-semibold med-text-primary">
                                    [หัวข้อเพิ่มเอง]
                                  </span>
                                )}
                              </div>
                              <div className="text-xs sm:text-sm font-medium text-slate-900">
                                {item.label}
                              </div>
                            </div>
                          </label>

                          <div className="flex items-center gap-2 shrink-0 pl-7 sm:pl-0">
                            <span className="text-[11px] font-mono text-slate-500 whitespace-nowrap tabular-nums">
                              {item.maxScoreLabel}
                            </span>

                            {!item.isPassFailGate && (
                              <select
                                disabled={!canEditSelectedCourse}
                                value={mappedTarget}
                                aria-label={`เลือกเกณฑ์น้ำหนักคะแนนของ ${item.label}`}
                                onChange={(e) =>
                                  handleTopicTargetChange(item.topicKey, e.target.value)
                                }
                                className={`px-2 py-1 text-[11px] rounded-md border max-w-[205px] disabled:bg-slate-100 ${
                                  isRemapped
                                    ? 'med-soft-chip font-medium'
                                    : 'bg-white border-slate-300 text-slate-700'
                                }`}
                              >
                                <optgroup label="เกณฑ์น้ำหนักหลัก (พร้อม % ปัจจุบัน)">
                                  {BUILT_IN_GRADE_BUCKETS.map((b) => {
                                    const pct = config.weights[b.id];
                                    return (
                                      <option key={b.id} value={b.id}>
                                        {b.id === defaultTarget
                                          ? `เกณฑ์: ${b.shortLabel} (${pct}%) [ค่าเริ่มต้น]`
                                          : `ย้ายเข้า: ${b.shortLabel} (${pct}%)`}
                                      </option>
                                    );
                                  })}
                                </optgroup>
                                {customGradeGroups.length > 0 && (
                                  <optgroup label="เกณฑ์น้ำหนักกลุ่มที่สร้างเอง">
                                    {customGradeGroups.map((grp) => (
                                      <option key={grp.id} value={grp.id}>
                                        กลุ่ม: {grp.name} ({grp.weightPercent}%)
                                      </option>
                                    ))}
                                  </optgroup>
                                )}
                              </select>
                            )}

                            {item.isCustom && canEditSelectedCourse && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => startEditingTopic(item)}
                                  aria-label={`แก้ไขหัวข้อ ${item.label}`}
                                  className="p-1 text-slate-400 hover:text-slate-800 cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteCustomTopic(expandedForm, item.id)}
                                  aria-label={`ลบหัวข้อ ${item.label}`}
                                  className="p-1 text-slate-400 hover:text-rose-700 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Section 3: TQF 3 Table + Weight Criteria Summary Matrix & Custom Combined Grade Groups Builder */}
        <div className="pt-5 border-t med-soft-divider space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold med-text-deep flex items-center gap-2">
                <SlidersHorizontal className="w-5 h-5 med-text-primary" aria-hidden="true" />
                3. เกณฑ์การวัดและประเมินผลตาม มคอ. 3 ({config.courseCode}) และสรุปหัวข้อที่ผูกไว้
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                จัดหมวดหมู่เกณฑ์น้ำหนักร้อยละ (หมวดความรู้ / ทักษะ / เจตคติ) กำหนดเกณฑ์ผ่าน (MPL หรือ %) และตรวจสอบหัวข้อจากแบบประเมินต่างๆ ที่นำมารวมคะแนน
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {canEditSelectedCourse && (
                <button
                  type="button"
                  onClick={handleApplyTqf3Preset}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold med-soft-chip border hover:opacity-90 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  ใช้แม่แบบ มคอ. 3 (ความรู้ 30 / ทักษะ 65 / เจตคติ 5)
                </button>
              )}
              <span
                className={`text-xs font-mono font-bold tabular-nums px-2.5 py-1 rounded-lg border ${
                  totalWeightPercent === 100
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border-amber-200'
                }`}
              >
                น้ำหนักรวมทั้งหมด: {totalWeightPercent}% / 100%
              </span>
              {totalWeightPercent !== 100 && canEditSelectedCourse && (
                <button
                  type="button"
                  onClick={handleNormalizeAllWeights}
                  className="px-2.5 py-1 text-xs font-medium med-btn-primary rounded-lg cursor-pointer"
                >
                  ปรับสัดส่วนให้รวม 100%
                </button>
              )}
            </div>
          </div>

          {presetAppliedNote && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-between gap-2 text-xs text-emerald-800">
              <span>{presetAppliedNote}</span>
              <button
                type="button"
                onClick={() => setPresetAppliedNote(null)}
                aria-label="ปิดการแจ้งเตือน"
                className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Live มคอ. 3 Domain Summary Table */}
          <Tqf3WeightTableCard config={config} />

          {/* Live Weight Criteria Cards (Built-in + Custom Groups) showing mapped topics */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {BUILT_IN_GRADE_BUCKETS.map((bucket) => {
              const weightVal = config.weights[bucket.id];
              const mappedTopics = topicsByWeightCriterion.get(bucket.id) ?? [];
              return (
                <div
                  key={bucket.id}
                  className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate">
                        {bucket.label}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                        {mappedTopics.length} หัวข้อที่นำมารวมคะแนน
                      </div>
                    </div>
                    <label className="flex items-center gap-1 shrink-0 text-xs">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        disabled={!canEditSelectedCourse}
                        value={weightVal}
                        onChange={(e) =>
                          handleBuiltInWeightChange(bucket.id, Number(e.target.value))
                        }
                        aria-label={`น้ำหนักร้อยละ ${bucket.shortLabel}`}
                        className="w-14 px-2 py-1 text-right font-mono font-bold bg-slate-50 border border-slate-300 rounded tabular-nums disabled:bg-slate-100"
                      />
                      <span className="text-slate-500">%</span>
                    </label>
                  </div>

                  {mappedTopics.length > 0 ? (
                    <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto pt-1 border-t border-slate-100">
                      {mappedTopics.map((tk) => (
                        <span
                          key={tk.topicKey}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] bg-slate-50 text-slate-700 border border-slate-200 rounded"
                          title={`${tk.formLabel}: ${tk.label}`}
                        >
                          <span className="font-mono font-semibold med-text-primary">
                            {(tk.formLabel || String(tk.formType)).split(' ')[0]}
                          </span>
                          <span className="truncate max-w-[140px]">{tk.label}</span>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <div className="text-[11px] text-slate-400 pt-1 border-t border-slate-100">
                      {bucket.id === 'osce' || bucket.id === 'writtenExam'
                        ? 'ใช้คะแนนสอบโดยตรง (หรือย้ายหัวข้อมาเพิ่มได้)'
                        : 'ยังไม่มีหัวข้อประเมินที่ผูกกับเกณฑ์นี้'}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Existing Custom Grade Groups */}
            <div className="lg:col-span-6 space-y-3">
              <div className="text-xs font-semibold med-text-deep flex items-center gap-1.5">
                <Layers className="w-4 h-4 med-text-primary" aria-hidden="true" />
                เกณฑ์น้ำหนักคะแนนกลุ่มที่สร้างเอง ({customGradeGroups.length} เกณฑ์)
              </div>

              {customGradeGroups.length === 0 ? (
                <div className="p-5 border border-dashed border-slate-300 rounded-xl bg-slate-50/70 text-xs text-slate-500">
                  ยังไม่มีเกณฑ์น้ำหนักกลุ่มเพิ่มเติม — ท่านสามารถสร้างเกณฑ์ใหม่ด้านขวา (เช่น &ldquo;คะแนนหัตถการเฉพาะทาง 15%&rdquo;) แล้วเลือกหัวข้อจากแบบประเมินต่างๆ มาลงในเกณฑ์นี้ได้ทันที
                </div>
              ) : (
                <div className="space-y-3">
                  {customGradeGroups.map((grp) => {
                    const isEditingTopics = editingGroupTopicsId === grp.id;
                    const resolvedList = topicsByWeightCriterion.get(grp.id) ?? [];
                    return (
                      <div
                        key={grp.id}
                        className="border med-border-soft rounded-xl p-4 bg-white space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-semibold med-text-deep">
                                {grp.name}
                              </span>
                              <span className="text-[10px] font-semibold med-soft-chip border px-1.5 py-0.5 rounded">
                                {TQF_DOMAIN_LABELS[grp.domainCategory ?? 'skill']}
                              </span>
                              {grp.passingCriterion && (
                                <span className="text-[10px] font-mono bg-slate-100 text-slate-700 border border-slate-200 px-1.5 py-0.5 rounded">
                                  เกณฑ์: {grp.passingCriterion}
                                </span>
                              )}
                            </div>
                            {(grp.subGroupLabel || grp.assessmentMethod) && (
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                {grp.subGroupLabel ? `${grp.subGroupLabel} · ` : ''}
                                {grp.assessmentMethod || 'ประเมินการปฏิบัติงาน'} ({grp.instrumentType || 'แบบประเมิน'})
                              </div>
                            )}
                            {grp.description && (
                              <div className="text-xs text-slate-500 mt-0.5">
                                {grp.description}
                              </div>
                            )}
                            <div className="text-[11px] font-mono med-text-primary mt-1 tabular-nums">
                              รวม {resolvedList.length} หัวข้อจากแบบประเมิน
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <label className="flex items-center gap-1.5 text-xs text-slate-600">
                              <span>น้ำหนัก</span>
                              <input
                                type="number"
                                min={0}
                                max={100}
                                disabled={!canEditSelectedCourse}
                                value={grp.weightPercent}
                                onChange={(e) =>
                                  handleUpdateGroupWeight(grp.id, Number(e.target.value))
                                }
                                className="w-16 px-2 py-1 font-mono text-right bg-white border border-slate-300 rounded-md tabular-nums disabled:bg-slate-100"
                              />
                              <span>%</span>
                            </label>
                            {canEditSelectedCourse && (
                              <button
                                type="button"
                                onClick={() => handleDeleteGradeGroup(grp.id)}
                                aria-label={`ลบเกณฑ์ ${grp.name}`}
                                className="p-1.5 text-slate-400 hover:text-rose-700 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* List of Included Topics */}
                        <div className="flex flex-wrap gap-1.5">
                          {resolvedList.map((found) => (
                            <span
                              key={found.topicKey}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] med-bg-soft text-slate-800 rounded-md border med-border-soft"
                            >
                              <span className="font-mono med-text-primary font-semibold">
                                {(found.formLabel || String(found.formType)).split(' ')[0]}
                              </span>
                              <span className="truncate max-w-[180px]">{found.label}</span>
                            </span>
                          ))}
                        </div>

                        {canEditSelectedCourse && (
                          <div>
                            <button
                              type="button"
                              onClick={() =>
                                setEditingGroupTopicsId(isEditingTopics ? null : grp.id)
                              }
                              className="text-xs font-medium med-text-primary hover:underline cursor-pointer"
                            >
                              {isEditingTopics
                                ? 'ซ่อนรายการเลือกหัวข้อ'
                                : 'ปรับเลือกหัวข้อที่นำมารวมในเกณฑ์นี้'}
                            </button>

                            {isEditingTopics && (
                              <div className="mt-2.5 p-3 bg-slate-50 border border-slate-200 rounded-lg max-h-56 overflow-y-auto space-y-2.5">
                                {formSectionsForPicker.map((sec) => (
                                  <div key={sec.formId} className="space-y-1">
                                    <div className="text-[11px] font-semibold med-text-deep">
                                      {sec.title}
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                                      {sec.items.map((topic) => {
                                        const checked = grp.includedItemIds.includes(
                                          topic.topicKey
                                        );
                                        return (
                                          <label
                                            key={topic.topicKey}
                                            className="flex items-start gap-2 text-[11px] text-slate-700 cursor-pointer hover:text-slate-950"
                                          >
                                            <input
                                              type="checkbox"
                                              checked={checked}
                                              onChange={() =>
                                                handleToggleTopicInGroup(
                                                  grp.id,
                                                  topic.topicKey
                                                )
                                              }
                                              className="mt-0.5 w-3.5 h-3.5 med-accent-input"
                                            />
                                            <span className="leading-snug">{topic.label}</span>
                                          </label>
                                        );
                                      })}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Create New Combined Grade Group / Percentage Criterion Form */}
            {canEditSelectedCourse && (
              <form
                onSubmit={handleCreateGradeGroup}
                className="lg:col-span-6 med-soft-panel rounded-xl p-4 space-y-3.5"
              >
                <div className="text-xs font-semibold med-text-deep">
                  สร้างเกณฑ์น้ำหนักร้อยละคะแนนใหม่ (เลือกหัวข้อได้จากทุกแบบประเมิน)
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <div className="sm:col-span-8">
                    <label className="block text-[11px] text-slate-600 mb-1">
                      ชื่อเกณฑ์น้ำหนักคะแนน *
                    </label>
                    <input
                      type="text"
                      required
                      value={newGroupName}
                      onChange={(e) => setNewGroupName(e.target.value)}
                      placeholder="เช่น ทักษะคลินิกและหัตถการรวม หรือ Case Report"
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] text-slate-600 mb-1">
                      น้ำหนักในเกรด (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={newGroupWeight}
                      onChange={(e) => setNewGroupWeight(Number(e.target.value))}
                      className="w-full px-3 py-2 text-xs font-mono text-right bg-white border border-slate-300 rounded-lg tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">
                    คำอธิบายเกณฑ์น้ำหนักคะแนน (ถ้ามี)
                  </label>
                  <input
                    type="text"
                    value={newGroupDesc}
                    onChange={(e) => setNewGroupDesc(e.target.value)}
                    placeholder="เช่น รวมคะแนนหัตถการและการดูแลผู้ป่วยจากแบบฟอร์มที่กำหนด..."
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  />
                </div>

                {/* มคอ. 3 Domain / Method / Instrument / Pass Criterion */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 p-3 bg-white/80 border med-border-soft rounded-lg">
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] text-slate-600 mb-1">
                      หมวดสมรรถนะ (มคอ. 3)
                    </label>
                    <select
                      value={newGroupDomain}
                      onChange={(e) => setNewGroupDomain(e.target.value as TqfDomainCategory)}
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                    >
                      <option value="knowledge">หมวดความรู้ (Knowledge)</option>
                      <option value="skill">หมวดทักษะ (Skill)</option>
                      <option value="attitude">หมวดเจตคติ (Attitude)</option>
                    </select>
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] text-slate-600 mb-1">
                      กลุ่มย่อย (Sub-group)
                    </label>
                    <input
                      type="text"
                      value={newGroupSubGroup}
                      onChange={(e) => setNewGroupSubGroup(e.target.value)}
                      placeholder="เช่น workplace based assessment"
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] text-slate-600 mb-1">
                      วิธีการประเมินผล
                    </label>
                    <select
                      value={newGroupMethod}
                      onChange={(e) => setNewGroupMethod(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                    >
                      <option value="ประเมินการปฏิบัติงาน">ประเมินการปฏิบัติงาน</option>
                      <option value="สอบลงกอง">สอบลงกอง</option>
                      <option value="ประเมินรายวิชา">ประเมินรายวิชา</option>
                    </select>
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] text-slate-600 mb-1">
                      ประเภทแบบประเมิน
                    </label>
                    <select
                      value={newGroupInstrument}
                      onChange={(e) => setNewGroupInstrument(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                    >
                      <option value="แบบประเมิน">แบบประเมิน</option>
                      <option value="ข้อสอบ">ข้อสอบ</option>
                    </select>
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] text-slate-600 mb-1">
                      เกณฑ์การประเมิน (แสดงผล)
                    </label>
                    <input
                      type="text"
                      value={newGroupPassingCriterion}
                      onChange={(e) => setNewGroupPassingCriterion(e.target.value)}
                      placeholder="เช่น MPL หรือ 60%"
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] text-slate-600 mb-1">
                      เกณฑ์ผ่านขั้นต่ำ (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={newGroupMinPassPercent}
                      onChange={(e) => setNewGroupMinPassPercent(e.target.value)}
                      placeholder="ว่าง = ใช้ MPL รวม"
                      className="w-full px-2.5 py-1.5 text-xs font-mono text-right bg-white border border-slate-300 rounded-md tabular-nums"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-slate-700">
                      เลือกหัวข้อที่จะนำมาคิดคะแนนในเกณฑ์นี้ ({newGroupSelectedTopics.length} หัวข้อ — เลือกภายหลังได้)
                    </span>
                    {newGroupSelectedTopics.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setNewGroupSelectedTopics([])}
                        className="text-slate-500 hover:text-slate-800 underline cursor-pointer"
                      >
                        ล้างที่เลือก
                      </button>
                    )}
                  </div>

                  <div className="bg-white border border-slate-200 rounded-lg p-3 max-h-56 overflow-y-auto space-y-3">
                    {formSectionsForPicker.map((sec) => (
                      <div key={sec.formId} className="space-y-1">
                        <div className="text-[11px] font-semibold med-text-deep border-b border-slate-100 pb-0.5">
                          {sec.title}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                          {sec.items.map((topic) => {
                            const checked = newGroupSelectedTopics.includes(topic.topicKey);
                            return (
                              <label
                                key={topic.topicKey}
                                className="flex items-start gap-2 text-[11px] text-slate-700 cursor-pointer hover:text-slate-950"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => handleToggleNewGroupTopic(topic.topicKey)}
                                  className="mt-0.5 w-3.5 h-3.5 med-accent-input shrink-0"
                                />
                                <span className="leading-snug">
                                  {topic.label}{' '}
                                  {topic.isCustom && (
                                    <span className="med-text-primary font-medium">(เพิ่มเอง)</span>
                                  )}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={!newGroupName.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium med-btn-primary rounded-lg disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    สร้างเกณฑ์น้ำหนักคะแนน
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>

      <EvaluationPaperFormExportModal
        isOpen={paperExportOpen}
        onClose={() => setPaperExportOpen(false)}
        course={config}
        initialFormId={expandedForm}
        wardOrUnit={config.subrotations[0] ?? ''}
        evaluatorName={authenticatedDisplayName ?? ''}
        onNotify={onNotify}
      />
    </div>
  );
}
