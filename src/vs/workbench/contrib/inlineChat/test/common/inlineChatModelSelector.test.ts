/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { mock } from '../../../../../base/test/common/mock.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { ILanguageModelChatMetadata, ILanguageModelsService } from '../../../chat/common/languageModels.js';
import { InlineChatModelSelector, PreferredInlineChatModels } from '../../common/inlineChatModelSelector.js';

function createMockMetadata(overrides: Partial<ILanguageModelChatMetadata> & { id: string }): ILanguageModelChatMetadata {
	const { id, ...rest } = overrides;
	return {
		extension: { value: 'test-extension', _lower: 'test-extension' },
		name: 'Test Model',
		vendor: 'test-vendor',
		family: 'test-family',
		version: '1.0',
		id,
		maxInputTokens: 100,
		maxOutputTokens: 100,
		isDefaultForLocation: {},
		isUserSelectable: true,
		modelPickerCategory: undefined,
		...rest,
	};
}

suite('InlineChatModelSelector', function () {

	ensureNoDisposablesAreLeakedInTestSuite();

	test('returns undefined when no models are available', function () {
		const mockService = new class extends mock<ILanguageModelsService>() {
			override lookupLanguageModel(_modelId: string): ILanguageModelChatMetadata | undefined {
				return undefined;
			}
			override getLanguageModelIds(): string[] {
				return [];
			}
		};

		const selector = new InlineChatModelSelector(mockService);
		const result = selector.findPreferredModel();

		assert.strictEqual(result, undefined);
	});

	test('returns Cerebras model when available by primary ID', function () {
		const cerebrasMetadata = createMockMetadata({
			id: PreferredInlineChatModels.CEREBRAS_MODEL_ID,
			vendor: PreferredInlineChatModels.CEREBRAS_VENDOR,
			family: PreferredInlineChatModels.CEREBRAS_FAMILY,
			isUserSelectable: true,
		});

		const mockService = new class extends mock<ILanguageModelsService>() {
			override lookupLanguageModel(modelId: string): ILanguageModelChatMetadata | undefined {
				if (modelId === PreferredInlineChatModels.CEREBRAS_MODEL_ID) {
					return cerebrasMetadata;
				}
				return undefined;
			}
			override getLanguageModelIds(): string[] {
				return [PreferredInlineChatModels.CEREBRAS_MODEL_ID];
			}
		};

		const selector = new InlineChatModelSelector(mockService);
		const result = selector.findPreferredModel();

		assert.deepStrictEqual(result, {
			metadata: cerebrasMetadata,
			identifier: PreferredInlineChatModels.CEREBRAS_MODEL_ID,
		});
	});

	test('falls back to Cerebras by vendor/family when primary ID not found', function () {
		const fallbackModelId = 'cerebras-alternative-model';
		const cerebrasMetadata = createMockMetadata({
			id: fallbackModelId,
			vendor: PreferredInlineChatModels.CEREBRAS_VENDOR,
			family: PreferredInlineChatModels.CEREBRAS_FAMILY,
			isUserSelectable: true,
		});

		const mockService = new class extends mock<ILanguageModelsService>() {
			override lookupLanguageModel(modelId: string): ILanguageModelChatMetadata | undefined {
				if (modelId === fallbackModelId) {
					return cerebrasMetadata;
				}
				return undefined;
			}
			override getLanguageModelIds(): string[] {
				return [fallbackModelId];
			}
		};

		const selector = new InlineChatModelSelector(mockService);
		const result = selector.findPreferredModel();

		assert.deepStrictEqual(result, {
			metadata: cerebrasMetadata,
			identifier: fallbackModelId,
		});
	});

	test('falls back to CustomOAI model when Cerebras not available', function () {
		const customOaiModelId = `test-${PreferredInlineChatModels.CUSTOM_OAI_MODEL_ID_SUBSTRING}-model`;
		const customOaiMetadata = createMockMetadata({
			id: customOaiModelId,
			vendor: PreferredInlineChatModels.CUSTOM_OAI_VENDOR,
			family: 'fireworks',
			isUserSelectable: true,
		});

		const mockService = new class extends mock<ILanguageModelsService>() {
			override lookupLanguageModel(modelId: string): ILanguageModelChatMetadata | undefined {
				if (modelId === customOaiModelId) {
					return customOaiMetadata;
				}
				return undefined;
			}
			override getLanguageModelIds(): string[] {
				return [customOaiModelId];
			}
		};

		const selector = new InlineChatModelSelector(mockService);
		const result = selector.findPreferredModel();

		assert.deepStrictEqual(result, {
			metadata: customOaiMetadata,
			identifier: customOaiModelId,
		});
	});

	test('prefers Cerebras over CustomOAI when both available', function () {
		const cerebrasMetadata = createMockMetadata({
			id: PreferredInlineChatModels.CEREBRAS_MODEL_ID,
			vendor: PreferredInlineChatModels.CEREBRAS_VENDOR,
			family: PreferredInlineChatModels.CEREBRAS_FAMILY,
			isUserSelectable: true,
		});

		const customOaiModelId = `test-${PreferredInlineChatModels.CUSTOM_OAI_MODEL_ID_SUBSTRING}-model`;
		const customOaiMetadata = createMockMetadata({
			id: customOaiModelId,
			vendor: PreferredInlineChatModels.CUSTOM_OAI_VENDOR,
			family: 'fireworks',
			isUserSelectable: true,
		});

		const mockService = new class extends mock<ILanguageModelsService>() {
			override lookupLanguageModel(modelId: string): ILanguageModelChatMetadata | undefined {
				if (modelId === PreferredInlineChatModels.CEREBRAS_MODEL_ID) {
					return cerebrasMetadata;
				}
				if (modelId === customOaiModelId) {
					return customOaiMetadata;
				}
				return undefined;
			}
			override getLanguageModelIds(): string[] {
				return [PreferredInlineChatModels.CEREBRAS_MODEL_ID, customOaiModelId];
			}
		};

		const selector = new InlineChatModelSelector(mockService);
		const result = selector.findPreferredModel();

		assert.deepStrictEqual(result, {
			metadata: cerebrasMetadata,
			identifier: PreferredInlineChatModels.CEREBRAS_MODEL_ID,
		});
	});

	test('skips models that are not user selectable', function () {
		const cerebrasMetadata = createMockMetadata({
			id: PreferredInlineChatModels.CEREBRAS_MODEL_ID,
			vendor: PreferredInlineChatModels.CEREBRAS_VENDOR,
			family: PreferredInlineChatModels.CEREBRAS_FAMILY,
			isUserSelectable: false,
		});

		const customOaiModelId = `test-${PreferredInlineChatModels.CUSTOM_OAI_MODEL_ID_SUBSTRING}-model`;
		const customOaiMetadata = createMockMetadata({
			id: customOaiModelId,
			vendor: PreferredInlineChatModels.CUSTOM_OAI_VENDOR,
			family: 'fireworks',
			isUserSelectable: true,
		});

		const mockService = new class extends mock<ILanguageModelsService>() {
			override lookupLanguageModel(modelId: string): ILanguageModelChatMetadata | undefined {
				if (modelId === PreferredInlineChatModels.CEREBRAS_MODEL_ID) {
					return cerebrasMetadata;
				}
				if (modelId === customOaiModelId) {
					return customOaiMetadata;
				}
				return undefined;
			}
			override getLanguageModelIds(): string[] {
				return [PreferredInlineChatModels.CEREBRAS_MODEL_ID, customOaiModelId];
			}
		};

		const selector = new InlineChatModelSelector(mockService);
		const result = selector.findPreferredModel();

		assert.deepStrictEqual(result, {
			metadata: customOaiMetadata,
			identifier: customOaiModelId,
		});
	});

	test('returns undefined when all preferred models are not user selectable', function () {
		const cerebrasMetadata = createMockMetadata({
			id: PreferredInlineChatModels.CEREBRAS_MODEL_ID,
			vendor: PreferredInlineChatModels.CEREBRAS_VENDOR,
			family: PreferredInlineChatModels.CEREBRAS_FAMILY,
			isUserSelectable: false,
		});

		const mockService = new class extends mock<ILanguageModelsService>() {
			override lookupLanguageModel(modelId: string): ILanguageModelChatMetadata | undefined {
				if (modelId === PreferredInlineChatModels.CEREBRAS_MODEL_ID) {
					return cerebrasMetadata;
				}
				return undefined;
			}
			override getLanguageModelIds(): string[] {
				return [PreferredInlineChatModels.CEREBRAS_MODEL_ID];
			}
		};

		const selector = new InlineChatModelSelector(mockService);
		const result = selector.findPreferredModel();

		assert.strictEqual(result, undefined);
	});

	test('does not match model with wrong vendor even if family matches', function () {
		const wrongVendorMetadata = createMockMetadata({
			id: 'wrong-vendor-model',
			vendor: 'wrong-vendor',
			family: PreferredInlineChatModels.CEREBRAS_FAMILY,
			isUserSelectable: true,
		});

		const mockService = new class extends mock<ILanguageModelsService>() {
			override lookupLanguageModel(modelId: string): ILanguageModelChatMetadata | undefined {
				if (modelId === 'wrong-vendor-model') {
					return wrongVendorMetadata;
				}
				return undefined;
			}
			override getLanguageModelIds(): string[] {
				return ['wrong-vendor-model'];
			}
		};

		const selector = new InlineChatModelSelector(mockService);
		const result = selector.findPreferredModel();

		assert.strictEqual(result, undefined);
	});

	test('CustomOAI match requires model ID substring', function () {
		const customOaiWithoutSubstring = createMockMetadata({
			id: 'customoai-other-model',
			vendor: PreferredInlineChatModels.CUSTOM_OAI_VENDOR,
			family: 'other',
			isUserSelectable: true,
		});

		const mockService = new class extends mock<ILanguageModelsService>() {
			override lookupLanguageModel(modelId: string): ILanguageModelChatMetadata | undefined {
				if (modelId === 'customoai-other-model') {
					return customOaiWithoutSubstring;
				}
				return undefined;
			}
			override getLanguageModelIds(): string[] {
				return ['customoai-other-model'];
			}
		};

		const selector = new InlineChatModelSelector(mockService);
		const result = selector.findPreferredModel();

		assert.strictEqual(result, undefined);
	});
});
