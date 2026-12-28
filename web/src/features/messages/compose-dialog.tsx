import {
  ArrowCounterClockwise,
  FloppyDisk,
  Paperclip,
  PaperPlaneTilt,
  Sparkle,
  X,
} from "@phosphor-icons/react";
import type { DraftAttachment, DraftRecord, MailAddress } from "@server/domain/types";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  useAiPolishDraft,
  useCreateDraft,
  useSendDraft,
  useSendMail,
  useUpdateDraft,
  useUploadAttachment,
} from "@/api";
import { AlertDialog, Dialog } from "@/components/dialogs";
import { InputPreview } from "@/components/input-preview";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { attachmentSize, checkFiles, MAX_SUBJECT } from "./mail-content";
import { formatAddressList, parseAddressList } from "./recipients";

export interface ComposeSeed {
  originalSender?: string;
  excerpt?: string;
  draft?: DraftRecord;
  replyToMessageId?: string | null;
  threadId?: string | null;
  to?: MailAddress[];
  cc?: MailAddress[];
  subject?: string;
  textBody?: string;
}

class RecipientFormatError extends Error {}

export function ComposeDialog({
  open,
  seed,
  onOpenChange,
}: {
  open: boolean;
  seed: ComposeSeed | null;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const formId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const bccRef = useRef<HTMLInputElement>(null);
  const attachRef = useRef<HTMLButtonElement>(null);
  const ccRef = useRef<HTMLInputElement>(null);
  const toRef = useRef<HTMLInputElement>(null);
  const subjectRef = useRef<HTMLInputElement>(null);

  const createDraft = useCreateDraft();
  const updateDraft = useUpdateDraft();
  const polishDraft = useAiPolishDraft();
  const sendDraft = useSendDraft();
  const sendMail = useSendMail();
  const uploadAtt = useUploadAttachment();

  const [draftId, setDraftId] = useState<string | null>(null);
  const [replyToId, setReplyToId] = useState<string | null>(null);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [toInput, setToInput] = useState("");
  const [bccInput, setBccInput] = useState("");
  const [showBcc, setShowBcc] = useState(false);
  const [bccError, setBccError] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState("");
  const [failedFiles, setFailedFiles] = useState<File[]>([]);
  const [ccInput, setCcInput] = useState("");
  const [showCc, setShowCc] = useState(false);
  const [subject, setSubject] = useState("");
  const [textBody, setTextBody] = useState("");
  const [attachments, setAttachments] = useState<DraftAttachment[]>([]);
  const [polishInstruction, setPolishInstruction] = useState("");
  const [undoSnapshot, setUndoSnapshot] = useState<{ subject: string; textBody: string } | null>(
    null,
  );
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [saved, setSaved] = useState<{
    to: string;
    cc: string;
    bcc: string;
    title: string;
    body: string;
    files: DraftAttachment[];
  } | null>(null);
  const [ccError, setCcError] = useState<string | null>(null);
  const [toError, setToError] = useState<string | null>(null);
  const [subjectError, setSubjectError] = useState<string | null>(null);
  const [dialogNotice, setDialogNotice] = useState<{
    kind: "error" | "success";
    message: string;
  } | null>(null);
  const [idemKey, setIdemKey] = useState(() => crypto.randomUUID());

  const snapshot = () => ({
    to: toInput,
    cc: ccInput,
    bcc: bccInput,
    title: subject,
    body: textBody,
    files: attachments,
  });
  const dirty =
    open &&
    saved !== null &&
    (saved.to !== toInput ||
      saved.cc !== ccInput ||
      saved.bcc !== bccInput ||
      saved.title !== subject ||
      saved.body !== textBody ||
      saved.files.length !== attachments.length ||
      saved.files.some((file, index) => file.id !== attachments[index]?.id));
  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    if (!open) return;
    const d = seed?.draft;
    setDraftId(d?.id ?? null);
    setReplyToId(d?.replyToMessageId ?? seed?.replyToMessageId ?? null);
    setThreadId(d?.threadId ?? seed?.threadId ?? null);
    const initialTo = formatAddressList(d?.to ?? seed?.to);
    const initialCc = formatAddressList(d?.cc ?? seed?.cc);
    const initialBcc = formatAddressList(d?.bcc);
    setBccInput(initialBcc);
    setShowBcc(Boolean(initialBcc));
    setBccError(null);
    setSaved({
      bcc: initialBcc,
      to: initialTo,
      cc: initialCc,
      title: d?.subject ?? seed?.subject ?? "",
      body: d?.textBody ?? seed?.textBody ?? "",
      files: d?.attachments ?? [],
    });
    setConfirmDiscard(false);
    setCcError(null);
    setToInput(initialTo);
    setCcInput(initialCc);
    setShowCc(Boolean(initialCc));
    setSubject(d?.subject ?? seed?.subject ?? "");
    setTextBody(d?.textBody ?? seed?.textBody ?? "");
    setAttachments(d?.attachments ?? []);
    setPolishInstruction("");
    setUndoSnapshot(null);
    setToError(null);
    setSubjectError(null);
    setDialogNotice(null);
    setIdemKey(crypto.randomUUID());
  }, [open, seed]);

  const resetIdempotency = () => {
    setIdemKey(crypto.randomUUID());
    setDialogNotice(null);
  };

  const busy =
    createDraft.isPending ||
    updateDraft.isPending ||
    polishDraft.isPending ||
    sendDraft.isPending ||
    sendMail.isPending ||
    Boolean(uploadProgress) ||
    uploadAtt.isPending;

  const sending = sendDraft.isPending || sendMail.isPending;
  const canSave = draftId
    ? dirty
    : Boolean(
        toInput.trim() ||
          ccInput.trim() ||
          bccInput.trim() ||
          subject.trim() ||
          textBody.trim() ||
          attachments.length,
      );
  const savingDraft = createDraft.isPending || updateDraft.isPending;

  const [richDraft, setRichDraft] = useState(Boolean(seed?.draft?.htmlBody));
  const replacingHtml = richDraft && textBody !== seed?.draft?.textBody;
  const subjectTooLong = subject.trim().length > MAX_SUBJECT;
  const subjectIssue = subjectTooLong ? t("mailbox.compose.subjectLimit") : subjectError;

  function buildDraftPayload() {
    const parsedTo = parseAddressList(toInput);
    const parsedCc = parseAddressList(ccInput);
    return {
      threadId,
      replyToMessageId: replyToId,
      to: parsedTo.valid,
      cc: parsedCc.valid,
      bcc: parseAddressList(bccInput).valid,
      ...(replacingHtml ? { htmlBody: null } : {}),
      subject: subject.trim(),
      textBody,
      attachmentIds: attachments.map((a) => a.id),
    };
  }

  function addressError(parsed: ReturnType<typeof parseAddressList>, cc = false) {
    if (parsed.tooMany) return t("mailbox.compose.tooMany");
    return cc ? t("mailbox.compose.invalidCc") : t("mailbox.compose.invalidRecipient");
  }

  function checkRecipientsFormat(required = false): boolean {
    const to = parseAddressList(toInput);
    const cc = parseAddressList(ccInput);
    const bcc = parseAddressList(bccInput);
    const invalidTo = to.invalid || (required && !to.valid.length);
    setToError(
      to.invalid ? addressError(to) : invalidTo ? t("mailbox.compose.missingRecipient") : null,
    );
    setCcError(cc.invalid ? addressError(cc, true) : null);
    setBccError(
      bcc.invalid
        ? bcc.tooMany
          ? t("mailbox.compose.tooMany")
          : t("mailbox.compose.invalidBcc")
        : null,
    );
    if (invalidTo) toRef.current?.focus();
    else if (cc.invalid) ccRef.current?.focus();
    else if (bcc.invalid) bccRef.current?.focus();
    else if (subjectTooLong) subjectRef.current?.focus();
    return !invalidTo && !cc.invalid && !bcc.invalid && !subjectTooLong;
  }

  // Throws RecipientFormatError instead of saving: persisting only the valid
  // subset would silently drop what the user typed.
  async function ensureDraftSaved(): Promise<string> {
    if (!checkRecipientsFormat()) throw new RecipientFormatError();
    const payload = buildDraftPayload();
    if (draftId) {
      const updated = await updateDraft.mutateAsync({ id: draftId, payload });
      if (replacingHtml) setRichDraft(false);
      setSaved(snapshot());
      return updated.id;
    }
    const created = await createDraft.mutateAsync(payload);
    setSaved(snapshot());
    setDraftId(created.id);
    return created.id;
  }

  async function handleSaveDraft() {
    if (!canSave || busy || failedFiles.length) return;
    setDialogNotice(null);
    try {
      await ensureDraftSaved();
      setDialogNotice({ kind: "success", message: t("mailbox.compose.draftSavedToast") });
    } catch (err) {
      if (err instanceof RecipientFormatError) return;
      setDialogNotice({
        kind: "error",
        message: t("mailbox.compose.draftSaveFailedToast", {
          message: err instanceof Error ? err.message : String(err),
        }),
      });
    }
  }

  async function handlePolish(instructionOverride?: string) {
    const instr = (instructionOverride ?? polishInstruction).trim();
    if (busy || !instr || failedFiles.length) return;
    setDialogNotice(null);
    try {
      const prev = { subject, textBody };
      const id = draftId && !dirty ? draftId : await ensureDraftSaved();
      const res = await polishDraft.mutateAsync({
        draftId: id,
        instruction: instr,
        applyToDraft: false,
      });

      setUndoSnapshot(prev);
      setSubject(res.polished.subject);
      setTextBody(res.polished.textBody);
      if (!instructionOverride) setPolishInstruction("");
      requestAnimationFrame(() => {
        bodyRef.current?.focus();
        bodyRef.current?.scrollIntoView({ block: "center" });
      });
      resetIdempotency();
      setDialogNotice({ kind: "success", message: t("mailbox.compose.polishedToast") });
    } catch (err) {
      if (err instanceof RecipientFormatError) return;
      setDialogNotice({
        kind: "error",
        message: t("mailbox.compose.polishFailedToast", {
          message: err instanceof Error ? err.message : String(err),
        }),
      });
    }
  }

  async function addFiles(files: File[]) {
    if (!files.length || busy) return;
    setDialogNotice(null);
    const issue = checkFiles(attachments, files);
    if (issue) {
      setDialogNotice({ kind: "error", message: t(`mailbox.compose.${issue}`) });
      return;
    }
    const failed: File[] = [];
    for (const [index, file] of files.entries()) {
      setUploadProgress(
        t("mailbox.compose.uploadProgress", {
          current: index + 1,
          count: files.length,
          name: file.name,
        }),
      );
      try {
        const uploaded = await uploadAtt.mutateAsync(file);
        setAttachments((prev) => [...prev, uploaded]);
        resetIdempotency();
      } catch {
        failed.push(file);
      }
    }
    setUploadProgress("");
    setFailedFiles(failed);
    if (!failed.length)
      setDialogNotice({
        kind: "success",
        message: t("mailbox.compose.attached", {
          count: files.length,
          size: attachmentSize([...attachments, ...files].reduce((n, f) => n + f.size, 0)),
        }),
      });
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setDialogNotice(null);
    if (busy || failedFiles.length || !checkRecipientsFormat(true)) return;
    const parsedTo = parseAddressList(toInput);
    const parsedCc = parseAddressList(ccInput);
    if (!subject.trim()) {
      setSubjectError(t("mailbox.compose.subjectRequired"));
      subjectRef.current?.focus();
      return;
    }

    try {
      if (draftId) {
        if (dirty) await ensureDraftSaved();
        await sendDraft.mutateAsync({ draftId, idempotencyKey: idemKey });
      } else {
        await sendMail.mutateAsync({
          to: parsedTo.valid,
          ...(parsedCc.valid.length ? { cc: parsedCc.valid } : {}),
          ...(bccInput.trim() ? { bcc: parseAddressList(bccInput).valid } : {}),
          subject: subject.trim(),
          textBody,
          ...(replyToId ? { replyToMessageId: replyToId } : {}),
          ...(attachments.length ? { attachmentIds: attachments.map((a) => a.id) } : {}),
          idempotencyKey: idemKey,
        });
      }
      onOpenChange(false);
      toast({ title: t("mailbox.compose.sentToast"), status: "normal" });
    } catch (err) {
      setDialogNotice({
        kind: "error",
        message: t("mailbox.compose.sendFailedToast", {
          message: err instanceof Error ? err.message : String(err),
        }),
      });
    }
  }

  const isReply = Boolean(seed?.replyToMessageId || seed?.draft?.replyToMessageId);
  const initialFocus = !(seed?.draft?.to.length || seed?.to?.length)
    ? toRef
    : !(seed?.draft?.subject || seed?.subject)
      ? subjectRef
      : bodyRef;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && busy) return;
        if (!next && dirty) {
          setConfirmDiscard(true);
          return;
        }
        onOpenChange(next);
      }}
      title={
        seed?.draft
          ? t("mailbox.compose.editDraft")
          : isReply
            ? t("mailbox.compose.replyTitle")
            : t("mailbox.compose.newTitle")
      }
      maxWidth="640px"
      footer={
        <div className="flex w-full min-w-0 flex-col gap-2">
          {uploadProgress && (
            <p role="status" className="m-0 truncate text-xs text-glaze-muted">
              {uploadProgress}
            </p>
          )}
          {!!failedFiles.length && (
            <div
              role="alert"
              className="flex flex-wrap items-center gap-2 text-xs text-glaze-danger-fg"
            >
              <span className="max-h-14 w-full overflow-y-auto [overflow-wrap:anywhere]">
                {t("mailbox.compose.failedFiles", {
                  names: failedFiles.map((f) => f.name).join(", "),
                })}
              </span>
              <Button
                size="sm"
                variant="secondary"
                disabled={busy}
                onClick={() => void addFiles(failedFiles)}
              >
                {t("common.retry")}
              </Button>
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => setFailedFiles([])}>
                {t("mailbox.compose.skipFiles")}
              </Button>
            </div>
          )}
          {dialogNotice && (
            <p
              role={dialogNotice.kind === "error" ? "alert" : "status"}
              className={
                dialogNotice.kind === "error"
                  ? "m-0 rounded-inner bg-glaze-danger-bg px-3.5 py-2.5 text-[13px] font-medium text-glaze-danger-fg"
                  : "m-0 rounded-inner bg-glaze-active-bg px-3.5 py-2 text-[12.5px] font-medium text-glaze-active-fg"
              }
            >
              {dialogNotice.message}
            </p>
          )}
          <div className="flex w-full items-center gap-2">
            <div>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                hidden
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  e.target.value = "";
                  void addFiles(files);
                }}
              />
              <Button
                type="button"
                variant="ghost"
                ref={attachRef}
                size="sm"
                aria-label={t("mailbox.compose.attachBtn")}
                aria-description={t("mailbox.compose.fileHint")}
                title={t("mailbox.compose.fileHint")}
                className="shrink-0 max-sm:size-10 max-sm:p-0"
                disabled={busy || !!failedFiles.length}
                onClick={() => fileInputRef.current?.click()}
              >
                <Paperclip size={17} weight="bold" aria-hidden="true" />
                {attachments.length > 0 && (
                  <span className="text-xs font-semibold tabular-nums">{attachments.length}</span>
                )}
                <span className="max-sm:hidden">
                  {uploadAtt.isPending
                    ? t("mailbox.compose.uploadingBtn")
                    : t("mailbox.compose.attachBtn")}
                </span>
              </Button>
            </div>

            <div className="ms-auto flex min-w-0 flex-wrap items-center justify-end gap-1.5 max-[360px]:[&_button]:text-xs max-sm:[&_button]:px-2.5 max-sm:[&_svg]:hidden">
              <Button
                type="button"
                variant="secondary"
                disabled={busy || !!failedFiles.length || !canSave}
                onClick={() => void handleSaveDraft()}
              >
                <FloppyDisk size={15} weight="bold" aria-hidden="true" />
                {savingDraft
                  ? t("mailbox.compose.savingDraftBtn")
                  : draftId
                    ? dirty
                      ? t("mailbox.compose.updateDraft")
                      : t("mailbox.compose.savedDraft")
                    : t("mailbox.compose.saveDraftBtn")}
              </Button>
              <Button
                type="submit"
                form={formId}
                variant="primary"
                disabled={busy || !!failedFiles.length}
              >
                <PaperPlaneTilt size={15} weight="fill" aria-hidden="true" />
                {sending ? t("mailbox.compose.sendingBtn") : t("mailbox.compose.sendBtn")}
              </Button>
            </div>
          </div>
        </div>
      }
      scrollBody
      initialFocus={initialFocus}
    >
      <form
        id={formId}
        method="post"
        onSubmit={handleSubmit}
        aria-busy={busy}
        onKeyDown={(event) => {
          if (
            (event.metaKey || event.ctrlKey) &&
            event.key.toLowerCase() === "s" &&
            !event.nativeEvent.isComposing
          ) {
            event.preventDefault();
            void handleSaveDraft();
            return;
          }
          // Enter in an address or subject field must not implicitly send mail.
          if (
            event.key === "Enter" &&
            event.target instanceof HTMLInputElement &&
            !event.nativeEvent.isComposing
          )
            event.preventDefault();
        }}
        noValidate
      >
        <fieldset disabled={busy} className="m-0 flex min-w-0 flex-col gap-3.5 border-0 p-0">
          <Field invalid={Boolean(toError)}>
            <div className="flex flex-wrap items-center justify-between gap-x-2">
              <FieldLabel htmlFor={`${formId}-to`}>{t("mailbox.compose.toLabel")}</FieldLabel>
              <div className="flex flex-wrap gap-x-3">
                {(!showCc || !ccInput.trim()) && (
                  <button
                    type="button"
                    aria-expanded={showCc}
                    onClick={() => {
                      setShowCc(!showCc);
                      if (showCc) {
                        setCcInput("");
                        setCcError(null);
                        toRef.current?.focus();
                      } else requestAnimationFrame(() => ccRef.current?.focus());
                    }}
                    className="min-h-9 cursor-pointer text-[12px] font-semibold text-glaze-active-icon hover:underline"
                  >
                    {showCc ? t("mailbox.compose.hideCc") : t("mailbox.compose.showCc")}
                  </button>
                )}
                {(!showBcc || !bccInput.trim()) && (
                  <button
                    type="button"
                    aria-expanded={showBcc}
                    onClick={() => {
                      setShowBcc(!showBcc);
                      if (showBcc) {
                        setBccInput("");
                        setBccError(null);
                        toRef.current?.focus();
                      } else requestAnimationFrame(() => bccRef.current?.focus());
                    }}
                    className="min-h-9 cursor-pointer text-[12px] font-semibold text-glaze-active-icon hover:underline"
                  >
                    {showBcc ? t("mailbox.compose.hideBcc") : t("mailbox.compose.showBcc")}
                  </button>
                )}
              </div>
            </div>
            <Input
              ref={toRef}
              id={`${formId}-to`}
              name="to"
              type="text"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              required
              aria-describedby={toError ? `${formId}-to-error` : undefined}
              aria-invalid={toError ? true : undefined}
              value={toInput}
              placeholder={t("mailbox.compose.toPlaceholder")}
              onChange={(e) => {
                setToInput(e.target.value);
                if (toError) setToError(null);
                resetIdempotency();
              }}
              onBlur={() => {
                if (!toInput.trim()) return;
                const p = parseAddressList(toInput);
                if (p.invalid) setToError(addressError(p));
              }}
            />
            <InputPreview input={toRef} value={toInput} />
            {toError && (
              <p
                id={`${formId}-to-error`}
                role="alert"
                className="m-0 text-[12px] font-medium text-glaze-danger-fg"
              >
                {toError}
              </p>
            )}
          </Field>

          {seed?.originalSender && (
            <p className="m-0 text-xs text-glaze-muted [overflow-wrap:anywhere]">
              {t("mailbox.compose.replyHint", { address: seed.originalSender })}
            </p>
          )}
          {showCc && (
            <Field invalid={Boolean(ccError)}>
              <FieldLabel htmlFor={`${formId}-cc`}>{t("mailbox.compose.ccLabel")}</FieldLabel>
              <Input
                ref={ccRef}
                aria-invalid={ccError ? true : undefined}
                aria-describedby={ccError ? `${formId}-cc-error` : undefined}
                id={`${formId}-cc`}
                name="cc"
                type="text"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={ccInput}
                onBlur={() => {
                  const cc = parseAddressList(ccInput);
                  if (cc.invalid) setCcError(addressError(cc, true));
                }}
                placeholder={t("mailbox.compose.toPlaceholder")}
                onChange={(e) => {
                  setCcError(null);
                  setCcInput(e.target.value);
                  resetIdempotency();
                }}
              />
              <InputPreview input={ccRef} value={ccInput} />
              {ccError && (
                <p
                  id={`${formId}-cc-error`}
                  role="alert"
                  className="m-0 text-[12px] font-medium text-glaze-danger-fg"
                >
                  {ccError}
                </p>
              )}
            </Field>
          )}

          {showBcc && (
            <Field invalid={Boolean(bccError)}>
              <FieldLabel htmlFor={`${formId}-bcc`}>{t("mailbox.compose.bccLabel")}</FieldLabel>
              <Input
                ref={bccRef}
                aria-invalid={bccError ? true : undefined}
                aria-describedby={bccError ? `${formId}-bcc-error` : undefined}
                id={`${formId}-bcc`}
                name="bcc"
                type="text"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={bccInput}
                onBlur={() => {
                  const bcc = parseAddressList(bccInput);
                  if (bcc.invalid)
                    setBccError(
                      bcc.tooMany ? t("mailbox.compose.tooMany") : t("mailbox.compose.invalidBcc"),
                    );
                }}
                placeholder={t("mailbox.compose.toPlaceholder")}
                onChange={(e) => {
                  setBccError(null);
                  setBccInput(e.target.value);
                  resetIdempotency();
                }}
              />
              <InputPreview input={bccRef} value={bccInput} />
              {bccError && (
                <p
                  id={`${formId}-bcc-error`}
                  role="alert"
                  className="m-0 text-[12px] font-medium text-glaze-danger-fg"
                >
                  {bccError}
                </p>
              )}
            </Field>
          )}

          <Field invalid={Boolean(subjectIssue)}>
            <FieldLabel htmlFor={`${formId}-subject`}>
              {t("mailbox.compose.subjectLabel")}
            </FieldLabel>
            <Input
              ref={subjectRef}
              id={`${formId}-subject`}
              name="subject"
              type="text"
              required
              aria-describedby={subjectIssue ? `${formId}-subject-error` : undefined}
              aria-invalid={subjectIssue ? true : undefined}
              value={subject}
              placeholder={t("mailbox.compose.subjectPlaceholder")}
              onChange={(e) => {
                setSubject(e.target.value);
                setSubjectError(null);
                setUndoSnapshot(null);
                resetIdempotency();
              }}
            />
            <InputPreview input={subjectRef} value={subject} />
            {subjectIssue && (
              <p
                id={`${formId}-subject-error`}
                role="alert"
                className="m-0 text-[12px] font-medium text-glaze-danger-fg"
              >
                {subjectIssue}
              </p>
            )}
          </Field>

          <Field>
            <FieldLabel htmlFor={`${formId}-body`}>{t("mailbox.compose.bodyLabel")}</FieldLabel>
            {richDraft && (
              <p className="m-0 text-xs text-glaze-muted">{t("mailbox.compose.htmlHint")}</p>
            )}
            <Textarea
              ref={bodyRef}
              id={`${formId}-body`}
              name="body"
              rows={6}
              className="max-sm:min-h-28"
              value={textBody}
              placeholder={t("mailbox.compose.bodyPlaceholder")}
              onChange={(e) => {
                setTextBody(e.target.value);
                setUndoSnapshot(null);
                resetIdempotency();
              }}
            />
          </Field>

          {seed?.excerpt && (
            <details className="glaze-disclosure rounded-inner bg-glaze-soft">
              <summary className="px-3 py-2.5 text-[13px] font-semibold text-glaze-label">
                {t("mailbox.body.preview")}
              </summary>
              <p
                dir="auto"
                className="m-0 px-3 pb-3 text-sm leading-6 whitespace-pre-wrap text-glaze-label [overflow-wrap:anywhere]"
              >
                {seed.excerpt}
              </p>
            </details>
          )}
          <details className="glaze-disclosure rounded-inner border border-glaze-line/70 bg-glaze-soft">
            <summary className="px-3 py-2.5 text-[13px] font-semibold text-glaze-active-fg">
              <Sparkle size={15} weight="fill" aria-hidden="true" />
              {t("mailbox.compose.polishTitle")}
            </summary>
            <div className="flex flex-col gap-2 px-3 pb-3">
              <p className="m-0 text-xs text-glaze-muted">{t("mailbox.compose.polishHint")}</p>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      [t("mailbox.compose.polishShorter"), "精简篇幅，保留核心信息"],
                      [t("mailbox.compose.polishFormal"), "改为更正式、专业的商务邮件语气"],
                      [t("mailbox.compose.polishToEn"), "Translate into natural business English"],
                      [t("mailbox.compose.polishToZh"), "翻译为自然得体的中文邮件"],
                    ] as const
                  ).map(([label, prompt]) => (
                    <button
                      key={label}
                      type="button"
                      disabled={busy || !!failedFiles.length || !textBody.trim()}
                      onClick={() => void handlePolish(prompt)}
                      className="cursor-pointer rounded-full bg-glaze-pill px-2.5 py-1 text-[11.5px] font-semibold text-glaze-label transition-colors hover:bg-glaze-active-bg hover:text-glaze-active-fg disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {label}
                    </button>
                  ))}
                  {undoSnapshot && (
                    <button
                      type="button"
                      onClick={() => {
                        setSubject(undoSnapshot.subject);
                        setTextBody(undoSnapshot.textBody);
                        resetIdempotency();
                        setUndoSnapshot(null);
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-glaze-pill px-2.5 py-1 text-[11.5px] font-semibold text-glaze-muted hover:text-glaze-ink"
                    >
                      <ArrowCounterClockwise size={12} weight="bold" aria-hidden="true" />
                      {t("mailbox.compose.undoPolish")}
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 max-[410px]:flex-col max-[410px]:items-stretch">
                <label htmlFor={`${formId}-polish`} className="sr-only">
                  {t("mailbox.compose.polishTitle")}
                </label>
                <Input
                  id={`${formId}-polish`}
                  name="polishInstruction"
                  maxLength={1000}
                  surface="white"
                  value={polishInstruction}
                  placeholder={t("mailbox.compose.polishPlaceholder")}
                  onChange={(e) => setPolishInstruction(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      void handlePolish();
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={busy || !!failedFiles.length || !polishInstruction.trim()}
                  onClick={() => void handlePolish()}
                >
                  <Sparkle size={14} weight="fill" aria-hidden="true" />
                  {polishDraft.isPending
                    ? t("mailbox.compose.polishingBtn")
                    : t("mailbox.compose.polishBtn")}
                </Button>
              </div>
            </div>
          </details>
          {attachments.length > 0 && (
            <div className="flex min-w-0 flex-col gap-1.5">
              <p className="m-0 text-xs text-glaze-muted">
                {t("mailbox.body.attachmentsTitle", { count: attachments.length })} ·{" "}
                {attachmentSize(attachments.reduce((total, file) => total + file.size, 0))} / 10 MB
              </p>
              {attachments.map((att) => (
                <div
                  key={att.id}
                  className="flex min-w-0 items-center gap-2 rounded-inner bg-glaze-soft px-3 py-1 text-[13px]"
                >
                  <Paperclip size={14} className="shrink-0" aria-hidden="true" />
                  <bdi className="min-w-0 flex-1 [overflow-wrap:anywhere]">{att.filename}</bdi>
                  <span className="shrink-0 text-xs text-glaze-muted">
                    {attachmentSize(att.size)}
                  </span>
                  <button
                    type="button"
                    aria-label={t("mailbox.compose.removeFile", { name: att.filename })}
                    className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-glaze-label hover:bg-glaze-danger-bg hover:text-glaze-danger-fg"
                    onClick={() => {
                      setAttachments((prev) => prev.filter((x) => x.id !== att.id));
                      setDialogNotice(null);
                      resetIdempotency();
                      attachRef.current?.focus();
                    }}
                  >
                    <X size={14} weight="bold" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </fieldset>
      </form>
      <AlertDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        title={t("mailbox.compose.discardTitle")}
        description={t("mailbox.compose.discardDescription")}
        cancelLabel={t("mailbox.compose.keepEditing")}
        confirmLabel={t("mailbox.compose.discard")}
        onConfirm={() => {
          setConfirmDiscard(false);
          onOpenChange(false);
        }}
      />
    </Dialog>
  );
}
