import type { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { expect, it } from "vite-plus/test";

import { resolveQuestionCardImage, resolveQuestionCardLink } from "./questionCardContent";

const ENV_ID = "env-1" as EnvironmentId;
const THREAD_ID = "thread-1" as ThreadId;

it("resolves direct markdown images without a thread and gates environment images on threadId", () => {
  expect(
    resolveQuestionCardImage("https://example.test/shot.png", {
      environmentId: ENV_ID,
      threadId: undefined,
    }),
  ).toMatchObject({
    _tag: "direct",
    uri: "https://example.test/shot.png",
    sourceKey: "https://example.test/shot.png",
    format: undefined,
  });

  expect(
    resolveQuestionCardImage("data:image/png;base64,AAAA", {
      environmentId: ENV_ID,
      threadId: undefined,
    }),
  ).toMatchObject({
    _tag: "direct",
    uri: "data:image/png;base64,AAAA",
  });

  expect(
    resolveQuestionCardImage("/tmp/shot.png", {
      environmentId: ENV_ID,
      threadId: undefined,
    }),
  ).toEqual({ _tag: "unavailable" });

  expect(
    resolveQuestionCardImage("/tmp/shot.png", {
      environmentId: ENV_ID,
      threadId: THREAD_ID,
    }),
  ).toMatchObject({
    _tag: "environment",
    resource: { _tag: "media-file", threadId: THREAD_ID, path: "/tmp/shot.png" },
  });

  expect(
    resolveQuestionCardImage("https://example.test/clip.mp4", {
      environmentId: ENV_ID,
      threadId: THREAD_ID,
    }),
  ).toEqual({ _tag: "unavailable" });
});

it("routes t3-thread links, hosted thread links, workflow run links, and safe external links", () => {
  expect(
    resolveQuestionCardLink("t3-thread://v1/thread-9", {
      environmentId: ENV_ID,
      appOrigins: [],
      resolveThread: () => null,
    }),
  ).toEqual({
    _tag: "thread",
    thread: { environmentId: ENV_ID, threadId: "thread-9" },
  });

  expect(
    resolveQuestionCardLink("t3-thread://v2/env-2/thread-2", {
      environmentId: ENV_ID,
      appOrigins: [],
      resolveThread: (link) => ({
        environmentId: link.environmentId as EnvironmentId,
        threadId: link.threadId,
      }),
    }),
  ).toEqual({
    _tag: "thread",
    thread: { environmentId: "env-2", threadId: "thread-2" },
  });

  expect(
    resolveQuestionCardLink("/workflows?env=env-1&run=run-42", {
      environmentId: ENV_ID,
      appOrigins: [],
      resolveThread: () => null,
    }),
  ).toEqual({
    _tag: "workflowRun",
    params: { environmentId: "env-1", runId: "run-42" },
  });

  for (const href of ["https://example.test/docs", "mailto:help@example.test", "tel:+15550100"]) {
    expect(
      resolveQuestionCardLink(href, {
        environmentId: ENV_ID,
        appOrigins: [],
        resolveThread: () => null,
      }),
    ).toEqual({ _tag: "external", href });
  }

  expect(
    resolveQuestionCardLink("javascript:alert(1)", {
      environmentId: ENV_ID,
      appOrigins: [],
      resolveThread: () => null,
    }),
  ).toBeNull();
});
