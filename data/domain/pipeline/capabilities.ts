/**
 * Type-level registry for calculation pipeline domains and stages.
 * Domains augment DomainRegistry and CapabilityMap via `declare module` next to their steps.
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface DomainRegistry {}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface CapabilityMap {}

export type DomainKey = keyof DomainRegistry;

export type ParsedCapabilityMap = {
    [K in DomainKey as `${K}.parsed`]: DomainRegistry[K];
};

export type AllCapabilities = ParsedCapabilityMap & CapabilityMap;
export type CapabilityId = keyof AllCapabilities;
