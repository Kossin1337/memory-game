/*
 * localStorage can throw (private mode, blocked or full storage), the game must
 * not. Values that could not be saved are kept in memory until the page closes,
 * so statistics keep adding up instead of starting over after every game.
 */
const unsaved = new Map<string, string>();

export const readStorage = (key: string): unknown => {
  try {
    return JSON.parse(
      unsaved.get(key) ?? window.localStorage.getItem(key) ?? "null"
    );
  } catch {
    return null;
  }
};

export const writeStorage = (key: string, value: unknown): void => {
  const json = JSON.stringify(value);
  try {
    window.localStorage.setItem(key, json);
    unsaved.delete(key);
  } catch {
    unsaved.set(key, json);
  }
};
