<?php

namespace App\Services\Sources;

use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;

/** Headlines from the seven days before an anomaly, used as explanation context. */
class GoogleNewsSource
{
    /** @return list<array{title: string, link: string, published: string}> */
    public function headlines(string $commodity, string $region, CarbonInterface $until, int $limit = 5): array
    {
        $until = CarbonImmutable::instance($until);
        $start = $until->subDays(7)->toDateString();
        $before = $until->addDay()->toDateString();
        try {
            $response = Http::timeout(20)->get(config('nusapulse.sources.news_rss'), [
                'q' => "\"{$commodity}\" \"{$region}\" after:{$start} before:{$before}",
                'hl' => 'id', 'gl' => 'ID', 'ceid' => 'ID:id',
            ]);
        } catch (ConnectionException) {
            return [];
        }
        if (! $response->successful()) {
            return [];
        }

        return $this->parse($response->body(), $limit);
    }

    /** @return list<array{title: string, link: string, published: string}> */
    public function parse(string $xml, int $limit = 5): array
    {
        $previous = libxml_use_internal_errors(true);
        $doc = simplexml_load_string($xml, options: LIBXML_NONET | LIBXML_NOCDATA);
        libxml_use_internal_errors($previous);
        if ($doc === false) {
            return [];
        }

        $items = [];
        foreach ($doc->channel->item ?? [] as $item) {
            $link = trim((string) $item->link);
            // Only http(s) links are shown; anything else is dropped.
            if (! str_starts_with($link, 'https://') && ! str_starts_with($link, 'http://')) {
                continue;
            }
            $items[] = [
                'title' => trim((string) $item->title),
                'link' => $link,
                'published' => trim((string) $item->pubDate),
            ];
            if (count($items) >= $limit) {
                break;
            }
        }

        return $items;
    }
}
