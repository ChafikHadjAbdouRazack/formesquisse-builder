import type { FormesquisseFieldTemplate, FormesquissePaletteConfiguration } from 'formesquisse-builder';
import { ComponentCollection } from 'survey-core';

const components = ComponentCollection.Instance;
const specializedType = 'formesquisse-courriel-professionnel';
export const compositeType = 'formesquisse-coordonnees';

if (!components.getCustomQuestionByName(specializedType)) {
  components.add({
    name: specializedType,
    questionJSON: { type: 'text', inputType: 'email', placeholder: 'prenom@exemple.bj' },
  });
}

if (!components.getCustomQuestionByName(compositeType)) {
  components.add({
    name: compositeType,
    elementsJSON: [
      { type: 'text', name: 'nom', title: 'Nom du contact' },
      { type: 'text', inputType: 'tel', name: 'telephone', title: 'Téléphone du contact' },
    ],
  });
}

export const customTemplates: readonly FormesquisseFieldTemplate[] = [
  {
    id: 'courriel-pro',
    label: 'Courriel professionnel',
    definition: { type: specializedType, title: 'Votre courriel professionnel' },
  },
  {
    id: 'coordonnees',
    label: 'Coordonnées complètes',
    definition: { type: compositeType, title: 'Vos coordonnées' },
  },
];

export const customPalette: FormesquissePaletteConfiguration = {
  categories: [
    {
      id: 'contact',
      label: 'Contact',
      items: [
        { template: 'courriel-pro' },
        {
          id: 'modeles-contact',
          label: 'Modèles de contact',
          items: [{ template: 'coordonnees' }],
        },
      ],
    },
    {
      id: 'champs-courants',
      label: 'Champs courants',
      items: [{ type: 'boolean', label: 'Confirmation Oui/Non' }, { type: 'text', label: 'Réponse courte' }],
    },
  ],
};
