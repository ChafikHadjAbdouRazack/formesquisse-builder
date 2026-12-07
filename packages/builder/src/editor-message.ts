export function formatEditorMessage(text: string, ...values: (string | number)[]): string {
  return values.length ? text.replace(/\{(\d+)\}/g, (token, index) => String(values[Number(index)] ?? token)) : text;
}

export type TranslateEditorMessage = typeof formatEditorMessage;
