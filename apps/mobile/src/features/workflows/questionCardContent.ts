import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { parseThreadLinkHref, type ThreadLink } from "@t3tools/shared/threadLinks";
import { parseWorkflowRunHref, type WorkflowRunLink } from "@t3tools/shared/workflowRunLinks";

import { normalizeNativeMarkdownUrl } from "../../lib/markdownLinks";
import { resolveMarkdownMediaPreview } from "../../lib/markdownMedia";
import { resolveMobileMarkdownMediaSource } from "../../lib/markdownMediaSource";
import type { MediaActionsSource } from "../../lib/mediaActionsSource";
import type { AssetResource } from "@t3tools/contracts/assets";

export type QuestionCardLinkTarget =
  | { readonly _tag: "thread"; readonly thread: ScopedThreadRef }
  | { readonly _tag: "workflowRun"; readonly params: WorkflowRunLink }
  | { readonly _tag: "external"; readonly href: string };

export function resolveQuestionCardLink(
  href: string,
  input: {
    readonly environmentId: EnvironmentId;
    readonly appOrigins: ReadonlyArray<string>;
    readonly resolveThread: (link: ThreadLink) => ScopedThreadRef | null;
  },
): QuestionCardLinkTarget | null {
  const threadLink = parseThreadLinkHref(href, input.appOrigins);
  if (threadLink) {
    const resolved = input.resolveThread(threadLink);
    const target =
      resolved ??
      (threadLink.environmentId === null
        ? scopeThreadRef(input.environmentId, threadLink.threadId)
        : null);
    return target === null ? null : { _tag: "thread", thread: target };
  }
  const workflowRun = parseWorkflowRunHref(href);
  if (workflowRun) {
    return { _tag: "workflowRun", params: workflowRun };
  }
  if (/^(?:https?|mailto|tel):/i.test(href)) {
    return { _tag: "external", href };
  }
  return null;
}

export type QuestionCardImageTarget =
  | {
      readonly _tag: "direct";
      readonly uri: string;
      readonly sourceKey: string;
      readonly format: "svg" | undefined;
      readonly actionsSource: MediaActionsSource | undefined;
    }
  | {
      readonly _tag: "environment";
      readonly resource: Extract<
        AssetResource,
        {
          readonly _tag: "attachment" | "media-file" | "draft-workspace-file" | "tool-output-image";
        }
      >;
      readonly srcFragment: string;
      readonly actionsSource: MediaActionsSource | undefined;
    }
  | { readonly _tag: "unavailable" };

export function resolveQuestionCardImage(
  href: string,
  input: {
    readonly environmentId: EnvironmentId;
    readonly threadId: ThreadId | undefined;
  },
): QuestionCardImageTarget {
  const media = resolveMobileMarkdownMediaSource(href, {
    threadId: input.threadId,
    workspaceRoot: null,
    imageEmbed: true,
  });
  const preview = resolveMarkdownMediaPreview(href, {
    environmentId: input.environmentId,
    threadId: input.threadId,
    workspaceRoot: null,
    imageEmbed: true,
  });
  if (media?.access === "direct") {
    if (media.kind !== "image") return { _tag: "unavailable" };
    return {
      _tag: "direct",
      uri: normalizeNativeMarkdownUrl(media.uri),
      sourceKey: media.uri,
      format: media.mimeType === "image/svg+xml" ? "svg" : undefined,
      actionsSource: preview?.source.actionsSource,
    };
  }
  if (media?.access === "environment" && media.kind === "image" && input.threadId !== undefined) {
    return {
      _tag: "environment",
      resource: media.resource,
      srcFragment: media.srcFragment,
      actionsSource: preview?.source.actionsSource,
    };
  }
  return { _tag: "unavailable" };
}
