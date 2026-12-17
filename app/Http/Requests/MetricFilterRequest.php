<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class MetricFilterRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'commodity' => ['nullable', 'integer', 'exists:commodities,id'],
            'region' => ['nullable', 'integer', 'exists:regions,id'],
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date', 'after_or_equal:from'],
            'anomaly' => ['nullable', 'boolean'],
        ];
    }

    /** @return array<string, mixed> */
    public function filters(): array
    {
        $data = $this->validated();

        return [
            'commodity' => isset($data['commodity']) ? (int) $data['commodity'] : null,
            'region' => isset($data['region']) ? (int) $data['region'] : null,
            'from' => $data['from'] ?? null,
            'to' => $data['to'] ?? null,
            'anomaly' => (bool) ($data['anomaly'] ?? false),
        ];
    }
}
