import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { DeviceRegistrationContext, type DeviceRegistrationState } from "./deviceContext"
import { OPERATIONAL_CODES, clearMachineId, getInstallationId, getMachineId, heartbeatSession, listMachines, registerDevice } from "../services/deviceService"
import type { ClientMachine } from "../services/deviceService"

const INITIAL_STATE: DeviceRegistrationState = {
  status: "loading",
  device: null,
  code: null,
  message: null,
  machines: [],
  choosing: false,
}

const HEARTBEAT_INTERVAL_MS = 10 * 60 * 1000

const MACHINE_FLOW_CODES = new Set([
  "installation_machine_mismatch",
  "machine_revoked",
  "machine_not_found",
  "machine_required",
])

function isOperationalCode(code: string): boolean {
  return OPERATIONAL_CODES.has(code)
}

export function DeviceRegistrationProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DeviceRegistrationState>(INITIAL_STATE)
  const runIdRef = useRef(0)
  const installationIdRef = useRef<string | null>(null)

  const enterMachineChoice = useCallback(async (message?: string | null) => {
    const res = await listMachines().catch(() => null)
    if (!res || !res.ok) {
      setState({
        status: "error",
        device: null,
        code: res && !res.ok ? res.code : "server_error",
        message: res && !res.ok ? res.message : "Không lấy được danh sách máy. Vui lòng thử lại.",
        machines: [],
        choosing: false,
      })
      return
    }
    setState({
      status: "awaiting_machine_choice",
      device: null,
      code: null,
      message: message ?? null,
      machines: res.machines as ClientMachine[],
      choosing: false,
    })
  }, [])

  const doRegister = useCallback(
    async (installationId: string, machineId: string | null | undefined, machineLabel: string | null | undefined, runId: number): Promise<boolean> => {
      const result = await registerDevice(installationId, undefined, machineId ?? null, machineLabel ?? null).catch(() => null)
      if (runIdRef.current !== runId) return false
      if (!result) {
        setState({ status: "error", device: null, code: "server_error", message: "Không đăng ký được thiết bị. Vui lòng thử lại.", machines: [], choosing: false })
        return false
      }
      if (result.ok) {
        setState({ status: "registered", device: result.device, code: null, message: null, machines: [], choosing: false })
        return true
      }
      if (MACHINE_FLOW_CODES.has(result.code)) {
        if (result.code === "machine_revoked" || result.code === "machine_not_found" || result.code === "installation_machine_mismatch") {
          await clearMachineId().catch(() => {})
        }
        await enterMachineChoice(result.message)
        return false
      }
      if (isOperationalCode(result.code)) {
        setState({ status: "error", device: null, code: result.code, message: result.message, machines: [], choosing: false })
        return false
      }
      setState({ status: "blocked", device: null, code: result.code, message: result.message, machines: [], choosing: false })
      return false
    },
    [enterMachineChoice],
  )

  const run = useCallback(async () => {
    const runId = ++runIdRef.current
    setState({ status: "loading", device: null, code: null, message: null, machines: [], choosing: false })
    let installationId: string
    try {
      installationId = await getInstallationId()
      installationIdRef.current = installationId
    } catch {
      if (runIdRef.current !== runId) return
      setState({ status: "error", device: null, code: "register_failed", message: "Không tạo được mã thiết bị. Vui lòng thử lại.", machines: [], choosing: false })
      return
    }
    let machineId: string | null = null
    try { machineId = await getMachineId() } catch { machineId = null }
    if (machineId) {
      await doRegister(installationId, machineId, null, runId)
      return
    }
    await enterMachineChoice()
  }, [doRegister, enterMachineChoice])

  const selectMachine = useCallback(async (machineId: string) => {
    const installationId = installationIdRef.current
    if (!installationId) return
    const runId = ++runIdRef.current
    setState((prev) => ({ ...prev, choosing: true }))
    await doRegister(installationId, machineId, null, runId)
  }, [doRegister])

  const createMachine = useCallback(async (label?: string) => {
    const installationId = installationIdRef.current
    if (!installationId) return
    const runId = ++runIdRef.current
    setState((prev) => ({ ...prev, choosing: true }))
    const machineLabel = label?.trim() ? label.trim().slice(0, 120) : null
    await doRegister(installationId, null, machineLabel, runId)
  }, [doRegister])

  useEffect(() => { void run() }, [run])

  useEffect(() => {
    if (state.status !== "registered") return
    let cancelled = false
    const beat = async () => {
      const installationId = installationIdRef.current
      if (!installationId) return
      const result = await heartbeatSession(installationId).catch(() => null)
      if (cancelled || !result) return
      if (result.ok) return
      if (result.code === "machine_revoked" || result.code === "device_revoked" || result.code === "session_revoked") {
        if (result.code === "machine_revoked") await clearMachineId().catch(() => {})
        setState({ status: "blocked", device: null, code: result.code, message: result.message, machines: [], choosing: false })
        return
      }
      if (result.code === "machine_not_found" || result.code === "installation_machine_mismatch") {
        await clearMachineId().catch(() => {})
        void enterMachineChoice(result.message)
        return
      }
      if (!result.operational) {
        setState({ status: "blocked", device: null, code: result.code, message: result.message, machines: [], choosing: false })
      }
    }
    const timer = window.setInterval(() => { void beat() }, HEARTBEAT_INTERVAL_MS)
    const onVisibilityChange = () => { if (document.visibilityState === "visible") void beat() }
    document.addEventListener("visibilitychange", onVisibilityChange)
    return () => {
      cancelled = true
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", onVisibilityChange)
    }
  }, [state.status, enterMachineChoice])

  const retry = useCallback(() => { void run() }, [run])

  const value = useMemo(() => ({ ...state, retry, selectMachine, createMachine }), [state, retry, selectMachine, createMachine])

  return <DeviceRegistrationContext.Provider value={value}>{children}</DeviceRegistrationContext.Provider>
}
