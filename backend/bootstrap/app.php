<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->trustProxies(
            at: array_values(array_filter(array_map('trim', explode(',', (string) env(
                'TRUSTED_PROXIES',
                '127.0.0.1,::1,10.0.0.0/8,172.16.0.0/12,192.168.0.0/16'
            )))))
        );

        $middleware->append(\App\Http\Middleware\SecurityHeaders::class);

        $middleware->alias([
            'role' => \App\Http\Middleware\EnsureUserHasRole::class,
            'permission' => \App\Http\Middleware\EnsureUserHasPermission::class,
            'staff.view' => \App\Http\Middleware\EnsureStaffViewPermission::class,
            'capability' => \App\Http\Middleware\EnsureStudentHasCapability::class,
            'account.active' => \App\Http\Middleware\EnsureAccountIsActive::class,
            'not.impersonating' => \App\Http\Middleware\RejectWritesWhileImpersonating::class,
            'not.readonly.staff' => \App\Http\Middleware\RejectWritesForReadOnlyStaff::class,
            'vault.integration' => \App\Http\Middleware\AuthenticateVaultIntegration::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        //
    })->create();
