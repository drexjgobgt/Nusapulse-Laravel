<?php

namespace App\Services\AskData;

/** A validated, structured reading of a question. Never contains SQL. */
final class QuestionIntent
{
    public const TYPES = ['latest', 'trend', 'anomalies', 'cheapest', 'most_expensive', 'biggest_rise'];

    public function __construct(
        public string $type,
        public ?int $commodityId,
        public ?int $regionId,
        public int $days,
        public string $parser,
    ) {}
}
