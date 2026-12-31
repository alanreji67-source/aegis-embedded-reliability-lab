export const SystemState = {
    NORMAL: "NORMAL",
    WARNING: "WARNING",
    SAFE_MODE: "SAFE_MODE"
};

export function determineState(
    faults,
    previousState = SystemState.NORMAL,
    resetRequested = false
) {
    const hasCritical = faults.some(
        fault => fault.severity === "CRITICAL"
    );

    const hasWarning = faults.some(
        fault => fault.severity === "WARNING"
    );

    if (hasCritical) {
        return SystemState.SAFE_MODE;
    }

    if (previousState === SystemState.SAFE_MODE) {
        if (!resetRequested || hasWarning) {
            return SystemState.SAFE_MODE;
        }
    }

    if (hasWarning) {
        return SystemState.WARNING;
    }

    return SystemState.NORMAL;
}