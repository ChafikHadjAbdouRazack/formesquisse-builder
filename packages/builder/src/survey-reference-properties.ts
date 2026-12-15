// Traverse SurveyJS structures only. Extensions, literal values and response
// mappings (including choicesByUrl.valueName) belong to the host.
const containers = new Set([
  'choices', 'rows', 'columns', 'items', 'validators', 'rateValues', 'totalRow',
  'elements', 'questions', 'templateElements', 'detailElements', 'choicesByUrl',
  'calculatedValues', 'triggers', 'completedHtmlOnCondition', 'navigateToUrlOnCondition',
]);
const dynamicText = new Set([
  'title', 'description', 'text', 'html', 'placeholder', 'navigationTitle', 'navigationDescription',
  'requiredErrorText', 'templateTitle', 'templateTabTitle', 'templateDescription',
  'completedHtml', 'completedBeforeHtml', 'loadingHtml',
]);

export function referenceProperty(parent: string, key: string) {
  if (parent === 'choicesByUrl') return key === 'url' ? 'text' : undefined;
  if (dynamicText.has(key)) return 'text';
  if (containers.has(key)) return 'container';
  if (key === 'expression' || /(?:If|Expression)$/.test(key)) return 'expression';
  if (key === 'choicesFromQuestion' || key === 'targetQuestion') return 'name';
}
