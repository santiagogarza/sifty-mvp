import type { Label } from "@/lib/domain/types";
import { id } from "@/lib/utils/ids";

/**
 * The first-run example tasks carry one label, named in the account's
 * language. Its id, not its name, marks it: every seeded example label's id
 * starts with this prefix, so the welcome card finds it in any language and
 * after a rename.
 */
export const EXAMPLE_LABEL_ID_PREFIX = "label_example";

/** Accounts seeded before the label was localized have only the name. */
const LEGACY_EXAMPLE_LABEL_NAME = "example";

export function exampleLabelSeedId(): string {
  return id(EXAMPLE_LABEL_ID_PREFIX);
}

export function isExampleLabel(label: Pick<Label, "id" | "name">): boolean {
  return (
    label.id.startsWith(`${EXAMPLE_LABEL_ID_PREFIX}_`) ||
    label.name.toLowerCase() === LEGACY_EXAMPLE_LABEL_NAME
  );
}
