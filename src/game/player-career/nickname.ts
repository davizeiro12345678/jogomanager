/** What an athlete is called when no nickname was chosen: the first name. */
export const nicknameFrom = (name: string) => name.trim().split(/\s+/)[0]!.slice(0, 16);
