<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class WatchlistRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'commodity_id' => ['required', 'integer', 'exists:commodities,id'],
            'region_id' => ['nullable', 'integer', 'exists:regions,id'],
            'threshold_pct' => ['required', 'numeric', 'min:1', 'max:200'],
            'direction' => ['required', 'in:up,down,both'],
            'notify_email' => ['boolean'],
        ];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return [
            'commodity_id' => 'komoditas',
            'region_id' => 'wilayah',
            'threshold_pct' => 'batas persen',
            'direction' => 'arah',
        ];
    }
}
