<?php

namespace App\Services\Pipeline;

use RuntimeException;

/** Thrown when another pipeline or reprocess already holds the pipeline lock. */
class PipelineBusyException extends RuntimeException {}
