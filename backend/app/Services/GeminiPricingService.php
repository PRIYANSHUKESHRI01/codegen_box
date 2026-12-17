<?php

namespace App\Services;

/**
 * Official Google AI Studio Gemini API token pricing & cost calculator
 * (rates per 1,000,000 tokens in USD from ai.google.dev/gemini-api/docs/pricing).
 *
 * Accounts separately for:
 *  - Text/structured prompt input tokens
 *  - Audio input tokens (multimodal audio transcription / voice verification)
 *  - Text output tokens + thinking tokens (`thoughtsTokenCount`, billed at output rate)
 *  - Audio output tokens (Gemini TTS synthesis)
 */
class GeminiPricingService
{
    /**
     * Pricing per 1M tokens in USD.
     *
     * @var array<string, array{text_in: float, audio_in: float, text_out: float, audio_out: float}>
     */
    public const MODEL_RATES = [
        'gemini-2.5-flash-lite' => [
            'text_in' => 0.10,
            'audio_in' => 0.30,
            'text_out' => 0.40,
            'audio_out' => 0.40,
        ],
        'gemini-2.5-flash' => [
            'text_in' => 0.30,
            'audio_in' => 1.00,
            'text_out' => 2.50,
            'audio_out' => 2.50,
        ],
        'gemini-2.5-pro' => [
            'text_in' => 1.25,
            'audio_in' => 1.25,
            'text_out' => 10.00,
            'audio_out' => 10.00,
        ],
        'gemini-2.5-flash-preview-tts' => [
            'text_in' => 0.50,
            'audio_in' => 0.50,
            'text_out' => 10.00,
            'audio_out' => 10.00,
        ],
        'gemini-2.5-pro-preview-tts' => [
            'text_in' => 1.00,
            'audio_in' => 1.00,
            'text_out' => 20.00,
            'audio_out' => 20.00,
        ],
        'gemini-3.1-flash-lite' => [
            'text_in' => 0.25,
            'audio_in' => 0.50,
            'text_out' => 1.50,
            'audio_out' => 1.50,
        ],
        'gemini-3-flash-preview' => [
            'text_in' => 0.50,
            'audio_in' => 1.00,
            'text_out' => 3.00,
            'audio_out' => 3.00,
        ],
        'gemini-3.8-flash' => [
            'text_in' => 0.75,
            'audio_in' => 3.00,
            'text_out' => 4.50,
            'audio_out' => 12.00,
        ],
        'gemini-3.8-flash-tts' => [
            'text_in' => 0.50,
            'audio_in' => 0.50,
            'text_out' => 9.00,
            'audio_out' => 9.00,
        ],
        'gemini-3.1-pro-preview' => [
            'text_in' => 2.00,
            'audio_in' => 2.00,
            'text_out' => 12.00,
            'audio_out' => 12.00,
        ],
    ];

    public function usdToInrRate(): float
    {
        $configured = (float) config('services.gemini.usd_to_inr', 86.0);

        return $configured > 0 ? $configured : 86.0;
    }

    /**
     * Resolves the rate card for a given Gemini model ID (matching prefixes safely).
     *
     * @return array{text_in: float, audio_in: float, text_out: float, audio_out: float}
     */
    public function ratesForModel(string $model): array
    {
        $norm = strtolower(trim($model));

        if (isset(self::MODEL_RATES[$norm])) {
            return self::MODEL_RATES[$norm];
        }

        if (str_contains($norm, 'tts')) {
            if (str_contains($norm, 'pro')) {
                return self::MODEL_RATES['gemini-2.5-pro-preview-tts'];
            }
            if (str_contains($norm, '3.8') || str_contains($norm, '3-')) {
                return self::MODEL_RATES['gemini-3.8-flash-tts'];
            }

            return self::MODEL_RATES['gemini-2.5-flash-preview-tts'];
        }

        if (str_contains($norm, 'flash-lite')) {
            return str_contains($norm, '3.') ? self::MODEL_RATES['gemini-3.1-flash-lite'] : self::MODEL_RATES['gemini-2.5-flash-lite'];
        }

        if (str_contains($norm, 'pro')) {
            return str_contains($norm, '3.') ? self::MODEL_RATES['gemini-3.1-pro-preview'] : self::MODEL_RATES['gemini-2.5-pro'];
        }

        if (str_contains($norm, '3.8') || str_contains($norm, '3.6') || str_contains($norm, '3.5')) {
            return self::MODEL_RATES['gemini-3.8-flash'];
        }

        if (str_contains($norm, '3-flash') || str_contains($norm, '3.0-flash')) {
            return self::MODEL_RATES['gemini-3-flash-preview'];
        }

        return self::MODEL_RATES['gemini-2.5-flash'];
    }

    /**
     * Computes exact token counts and USD spend from Gemini's `usageMetadata` payload.
     *
     * @param  array<string, mixed>  $usageMetadata
     * @return array{
     *   input_tokens: int,
     *   audio_input_tokens: int,
     *   output_tokens: int,
     *   audio_output_tokens: int,
     *   thinking_tokens: int,
     *   total_input_tokens: int,
     *   total_output_tokens: int,
     *   cost_usd: float,
     * }
     */
    public function calculate(string $model, array $usageMetadata): array
    {
        $promptTotal = max(0, (int) ($usageMetadata['promptTokenCount'] ?? 0));
        $candidatesTotal = max(0, (int) ($usageMetadata['candidatesTokenCount'] ?? 0));
        $thinkingTokens = max(0, (int) ($usageMetadata['thoughtsTokenCount'] ?? 0));

        $audioInputTokens = 0;
        foreach ((array) ($usageMetadata['promptTokensDetails'] ?? []) as $detail) {
            if (! is_array($detail)) {
                continue;
            }
            if (strtoupper((string) ($detail['modality'] ?? '')) === 'AUDIO') {
                $audioInputTokens += max(0, (int) ($detail['tokenCount'] ?? 0));
            }
        }
        $audioInputTokens = min($promptTotal, $audioInputTokens);
        $textInputTokens = max(0, $promptTotal - $audioInputTokens);

        $audioOutputTokens = 0;
        foreach ((array) ($usageMetadata['candidatesTokensDetails'] ?? []) as $detail) {
            if (! is_array($detail)) {
                continue;
            }
            if (strtoupper((string) ($detail['modality'] ?? '')) === 'AUDIO') {
                $audioOutputTokens += max(0, (int) ($detail['tokenCount'] ?? 0));
            }
        }
        $audioOutputTokens = min($candidatesTotal, $audioOutputTokens);
        $textOutputTokens = max(0, $candidatesTotal - $audioOutputTokens) + $thinkingTokens;

        $rates = $this->ratesForModel($model);

        $costUsd = (
            ($textInputTokens * $rates['text_in'])
            + ($audioInputTokens * $rates['audio_in'])
            + ($textOutputTokens * $rates['text_out'])
            + ($audioOutputTokens * $rates['audio_out'])
        ) / 1_000_000;

        return [
            'input_tokens' => $textInputTokens,
            'audio_input_tokens' => $audioInputTokens,
            'output_tokens' => $textOutputTokens,
            'audio_output_tokens' => $audioOutputTokens,
            'thinking_tokens' => $thinkingTokens,
            'total_input_tokens' => $promptTotal,
            'total_output_tokens' => $candidatesTotal + $thinkingTokens,
            'cost_usd' => round($costUsd, 6),
        ];
    }
}
