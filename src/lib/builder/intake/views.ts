/**
 * Game builder · welk Svelte-component bij welk veldtype hoort.
 * (fields.ts zegt wat een antwoord IS; dit bestand hoe je het invult.)
 */
import type { Component } from 'svelte';
import type { FieldType } from './types';
import TextInput from './fields/TextInput.svelte';
import ChoiceInput from './fields/ChoiceInput.svelte';
import MultiInput from './fields/MultiInput.svelte';
import RankingInput from './fields/RankingInput.svelte';
import ScaleInput from './fields/ScaleInput.svelte';
import TwoTruthsInput from './fields/TwoTruthsInput.svelte';
import GuessGroupInput from './fields/GuessGroupInput.svelte';
import PhotoInput from './fields/PhotoInput.svelte';
import VoiceInput from './fields/VoiceInput.svelte';
import DrawingInput from './fields/DrawingInput.svelte';
import SongInput from './fields/SongInput.svelte';
import MapInput from './fields/MapInput.svelte';
import ColorInput from './fields/ColorInput.svelte';
import ConsentInput from './fields/ConsentInput.svelte';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyInput = Component<any>;

export const FIELD_VIEWS: Record<FieldType, AnyInput> = {
	short_text: TextInput,
	long_text: TextInput,
	number: TextInput,
	date: TextInput,
	secret_fact: TextInput,
	quote: TextInput,
	choice: ChoiceInput,
	binary: ChoiceInput,
	image_choice: ChoiceInput,
	pick_person: ChoiceInput,
	prediction: ChoiceInput,
	never_have_i: ChoiceInput,
	multi_choice: MultiInput,
	ranking: RankingInput,
	slider: ScaleInput,
	rating: ScaleInput,
	emoji_scale: ScaleInput,
	percent: ScaleInput,
	two_truths: TwoTruthsInput,
	guess_group: GuessGroupInput,
	photo: PhotoInput,
	old_photo: PhotoInput,
	drawing: DrawingInput,
	voice: VoiceInput,
	song: SongInput,
	map_point: MapInput,
	color: ColorInput,
	consent: ConsentInput
};
