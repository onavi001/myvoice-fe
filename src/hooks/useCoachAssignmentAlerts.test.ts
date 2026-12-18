import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CoachAssignmentNotice } from "../types/coach";

vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => true } }));

type Scheduled = { id: number; title: string; body: string; isExactNotification?: boolean };
const plugin = {
  scheduled: [] as Scheduled[],
  requestPermissions: vi.fn(async () => ({ display: "granted" })),
  schedule: vi.fn(async ({ notifications }: { notifications: Scheduled[] }) => {
    plugin.scheduled.push(...notifications);
  }),
};
vi.mock("@capacitor/local-notifications", () => ({ LocalNotifications: plugin }));

const { useCoachAssignmentAlerts } = await import("./useCoachAssignmentAlerts");

const assignment = { routineId: "65f0a1b2c3d4e5f678901234", routineName: "Fuerza" } as CoachAssignmentNotice;

beforeEach(() => {
  plugin.scheduled = [];
  vi.clearAllMocks();
});
afterEach(cleanup);

describe("useCoachAssignmentAlerts", () => {
  it("avisa de la rutina nueva sin pedir alarmas exactas, que abrirían los ajustes del sistema al entrar", async () => {
    renderHook(() => useCoachAssignmentAlerts([assignment]));

    await waitFor(() => expect(plugin.scheduled).toHaveLength(1));
    expect(plugin.scheduled[0]).toMatchObject({ body: 'Tu coach te asignó "Fuerza".', isExactNotification: false });
  });
});
