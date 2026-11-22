import type { CreateTaskInput, ListTasksInput } from './schema'

/** What the host app must provide for the task tools. The tools never touch data themselves. */
export type TaskService = {
  createTask(
    familyId: string,
    memberId: string,
    input: CreateTaskInput,
  ): Promise<{ ok: true; task: unknown } | ({ ok: false } & Record<string, unknown>)>
  listTasks(familyId: string, memberId: string, input: ListTasksInput): Promise<unknown>
  /** Completes the open task with that title (and assignee, when given); ambiguous titles are reported. */
  completeTaskByTitle(
    familyId: string,
    memberId: string,
    title: string,
    assignee?: string,
  ): Promise<
    | { ok: true; task: Record<string, unknown>; next: unknown }
    | ({ ok: false } & Record<string, unknown>)
  >
}
