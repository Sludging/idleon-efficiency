import type { CombinatorialSolver } from './combinatorialSolver';

const solverRegistry = new Map<string, CombinatorialSolver<any, any>>();

/**
 * Registers a pure combinatorial solver by its unique ID.
 * Both the Web Worker entry and main-thread fallback resolve solvers from this registry.
 */
export function registerCombinatorialSolver<TInput, TSolution>(
    solver: CombinatorialSolver<TInput, TSolution>,
): void {
    solverRegistry.set(solver.id, solver);
}

/**
 * Looks up a registered combinatorial solver by ID.
 */
export function getCombinatorialSolver<TInput = unknown, TSolution = unknown>(
    solverId: string,
): CombinatorialSolver<TInput, TSolution> | undefined {
    return solverRegistry.get(solverId) as CombinatorialSolver<TInput, TSolution> | undefined;
}

/**
 * Removes a registered solver by ID. Primarily used for test isolation.
 */
export function unregisterCombinatorialSolver(solverId: string): boolean {
    return solverRegistry.delete(solverId);
}
