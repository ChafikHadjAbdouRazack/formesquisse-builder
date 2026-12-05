import { useId, useState } from 'react';

const questionTypes = {
  text: {
    label: 'Texte',
    description: 'Une réponse libre sur une ligne',
    title: 'Nouvelle question texte',
    icon: 'Aa',
  },
  radiogroup: {
    label: 'Choix unique',
    description: 'Une réponse parmi les options',
    title: 'Nouvelle question à choix unique',
    icon: '◉',
  },
} as const;

type QuestionType = keyof typeof questionTypes;

interface Choice {
  value: string;
  text: string;
}

type Question = {
  name: string;
  title: string;
  description?: string;
  isRequired?: boolean;
} & ({ type: 'text' } | { type: 'radiogroup'; choices: Choice[] });

interface SurveyDraft {
  pages: [{ name: string; title: string; elements: Question[] }];
}

const emptyDraft: SurveyDraft = {
  pages: [{ name: 'page1', title: 'Page 1', elements: [] }],
};

export function QuestionEditor() {
  const headingId = useId();
  const [draft, setDraft] = useState(emptyDraft);
  const [selectedIndex, setSelectedIndex] = useState<number>();
  const [page] = draft.pages;
  const questions = page.elements;
  const selectedQuestion = selectedIndex === undefined ? undefined : questions[selectedIndex];

  function updateQuestions(elements: Question[]) {
    setDraft({ pages: [{ ...page, elements }] });
  }

  function isNameUsed(name: string, exceptIndex?: number) {
    return questions.some((question, index) => (
      index !== exceptIndex && question.name.toLowerCase() === name.toLowerCase()
    ));
  }

  function addQuestion(type: QuestionType) {
    let number = questions.length + 1;

    while (isNameUsed(`question_${number}`)) {
      number += 1;
    }

    const properties = { name: `question_${number}`, title: questionTypes[type].title };
    const question: Question = type === 'text' ? { ...properties, type } : {
      ...properties,
      type,
      choices: [
        { value: 'option_1', text: 'Option 1' },
        { value: 'option_2', text: 'Option 2' },
      ],
    };

    updateQuestions([...questions, question]);
    setSelectedIndex(questions.length);
  }

  function updateSelectedQuestion(next: Question) {
    updateQuestions(questions.map((question, index) => index === selectedIndex ? next : question));
  }

  return (
    <section className="fq-editor" aria-labelledby={headingId}>
      <h1 id={headingId}>Éditeur de formulaires</h1>
      <div className="fq-editor-layout">
        <aside className="fq-editor-panel" aria-labelledby={`${headingId}-palette`}>
          <h2 id={`${headingId}-palette`}>Types de questions</h2>
          <div className="fq-editor-palette">
            {(Object.keys(questionTypes) as QuestionType[]).map((type) => (
              <button className="fq-palette-button" key={type} type="button" onClick={() => addQuestion(type)}>
                <span className="fq-type-icon" aria-hidden="true">{questionTypes[type].icon}</span>
                <span>
                  <strong>{questionTypes[type].label}</strong>
                  <small>{questionTypes[type].description}</small>
                </span>
                <span className="fq-palette-add" aria-hidden="true">+</span>
              </button>
            ))}
          </div>
        </aside>

        <section className="fq-editor-panel fq-editor-page" aria-labelledby={`${headingId}-page`}>
          <h2 id={`${headingId}-page`}>{page.title}</h2>
          {questions.length === 0 ? (
            <p className="fq-editor-empty-page">Ajoutez une question depuis la palette pour commencer.</p>
          ) : (
            <ul className="fq-question-list">
              {questions.map((question, index) => (
                <li key={question.name}>
                  <QuestionCard
                    question={question}
                    selected={index === selectedIndex}
                    onSelect={() => setSelectedIndex(index)}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="fq-editor-panel" aria-labelledby={`${headingId}-properties`}>
          <h2 id={`${headingId}-properties`}>Propriétés</h2>
          {selectedQuestion ? (
            <QuestionProperties
              key={selectedIndex}
              question={selectedQuestion}
              isNameUsed={(name) => isNameUsed(name, selectedIndex)}
              onChange={updateSelectedQuestion}
            />
          ) : (
            <p className="fq-editor-hint">Sélectionnez une question pour modifier ses propriétés.</p>
          )}
        </aside>
      </div>
    </section>
  );
}

function QuestionCard({ question, selected, onSelect }: {
  question: Question;
  selected: boolean;
  onSelect: () => void;
}) {
  const title = question.title.trim() || question.name;

  return (
    <button
      className="fq-question-card"
      type="button"
      aria-label={question.isRequired ? `${title}, obligatoire` : title}
      aria-pressed={selected}
      onClick={onSelect}
    >
      <span className="fq-question-title">
        {title}
        {question.isRequired && <span className="fq-required" aria-hidden="true"> *</span>}
      </span>
      {question.description && <span className="fq-editor-hint">{question.description}</span>}
      {question.type === 'text' ? (
        <span className="fq-question-input" aria-hidden="true">Votre réponse</span>
      ) : (
        <span className="fq-question-options" aria-hidden="true">
          {question.choices.map((choice) => (
            <span className="fq-question-option" key={choice.value}>{choice.text.trim() || choice.value}</span>
          ))}
        </span>
      )}
    </button>
  );
}

function QuestionProperties({ question, isNameUsed, onChange }: {
  question: Question;
  isNameUsed: (name: string) => boolean;
  onChange: (question: Question) => void;
}) {
  const nameErrorId = useId();
  const [nameInput, setNameInput] = useState(question.name);
  const nameError = getNameError(nameInput);

  function getNameError(value: string) {
    const name = value.trim();

    if (!name) return 'Saisissez un nom technique.';
    if (isNameUsed(name)) return 'Ce nom technique est déjà utilisé.';
  }

  function changeName(value: string) {
    setNameInput(value);

    if (!getNameError(value)) {
      onChange({ ...question, name: value.trim() });
    }
  }

  return (
    <div className="fq-question-properties">
      <label>
        Libellé
        <input value={question.title} onChange={(event) => onChange({ ...question, title: event.target.value })} />
      </label>
      <label>
        Texte d’aide
        <textarea
          rows={2}
          value={question.description ?? ''}
          onChange={(event) => onChange({ ...question, description: event.target.value })}
        />
      </label>
      <div>
        <label>
          Nom technique
          <input
            value={nameInput}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={Boolean(nameError)}
            aria-describedby={nameError ? nameErrorId : undefined}
            onChange={(event) => changeName(event.target.value)}
            onBlur={() => !nameError && setNameInput(question.name)}
          />
        </label>
        {nameError && <p className="fq-field-error" id={nameErrorId} role="status">{nameError}</p>}
      </div>
      <label className="fq-required-checkbox">
        <input
          type="checkbox"
          checked={question.isRequired ?? false}
          onChange={(event) => onChange({ ...question, isRequired: event.target.checked })}
        />
        Réponse obligatoire
      </label>
      {question.type === 'radiogroup' && (
        <fieldset className="fq-option-properties">
          <legend>Options</legend>
          {question.choices.map((choice, index) => (
            <label key={choice.value}>
              Option {index + 1}
              <input
                value={choice.text}
                onChange={(event) => onChange({
                  ...question,
                  choices: question.choices.map((current) => current.value === choice.value
                    ? { ...current, text: event.target.value }
                    : current),
                })}
              />
            </label>
          ))}
        </fieldset>
      )}
    </div>
  );
}
