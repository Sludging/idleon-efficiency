import { DocumentData, QueryDocumentSnapshot, SnapshotOptions, WithFieldValue } from "firebase/firestore";

const jsonStartPattern = /[{[]/;
const MISSING_OR_INVALID = Symbol("missingOrInvalid");

export class Cloudsave {
    fields: Map<string, any> = new Map();
    private cachedJson: Record<string, any> | undefined;
    private decodedFields: Map<string, unknown> = new Map();

    constructor() {}

    addField = (key: string, data: object | undefined) => {
        this.fields.set(key, data);
        this.cachedJson = undefined;
        this.decodedFields.delete(key);
    }

    get = (key: string) => {
        return this.fields.get(key);
    }

    /** Decode each JSON field at most once per save, preserving caller-specific fallbacks. */
    getJson = <T,>(key: string, emptyValue: T): T => {
        if (this.decodedFields.has(key)) {
            const cached = this.decodedFields.get(key);
            return cached === MISSING_OR_INVALID ? emptyValue : cached as T;
        }

        const raw = this.fields.get(key);
        try {
            if (typeof raw === "string" && jsonStartPattern.test(raw)) {
                const parsed = JSON.parse(raw);
                this.decodedFields.set(key, parsed);
                return parsed as T;
            }
            if (raw) {
                this.decodedFields.set(key, raw);
                return raw as T;
            }
        }
        catch (e) {
            console.debug(key, raw, e);
        }

        this.decodedFields.set(key, MISSING_OR_INVALID);
        return emptyValue;
    }

    fakePlayerNames = () => {
        let finalCount = 0;
        [...Array(10)].map((_, index) => {
            if (this.fields.has(`Exp0_${index}`)) {
                finalCount += 1;
            }
        });

        return [...Array(finalCount)].map((_, number) => `Player_${number}`);
    }

    toJSON = () => {
      if (!this.cachedJson) {
          this.cachedJson = Object.fromEntries(this.fields);
      }
      return this.cachedJson;
    }

    static fromJSON = (jsonData: Map<string, any>): Cloudsave => {
        const cloudsave = new Cloudsave();
        Object.entries(jsonData).forEach(([key, keyData]) => {
            cloudsave.addField(key, keyData);
        })
        return cloudsave;
    }

  }

export const safeJsonParse = <T,>(doc: Cloudsave, key: string, emptyValue: T): T => {
    const data = doc.get(key);
    try {
        if (typeof (data) === "string") {
            return JSON.parse(doc.get(key))
        }
        return data;
    }
    catch (e) {
        console.debug(key, doc.get(key), e)
    }
    return emptyValue;
}
  
export const cloudsaveConverter = {
    toFirestore(_: WithFieldValue<Cloudsave>): DocumentData {
      return {}
    },
    fromFirestore(
      snapshot: QueryDocumentSnapshot,
      options: SnapshotOptions
    ): Cloudsave {
      const data = snapshot.data(options)!;
      const cloudsave = new Cloudsave();
      Object.entries(data).forEach(([key, keyData]) => {
          cloudsave.addField(key, keyData);
      })

      return cloudsave;
    }
  };
  