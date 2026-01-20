import http from 'k6/http';
import { group } from 'k6';
import { logIn } from '../auth.js';
import config from '../config.js';

export const options = {
    stages: config.loadTest.stages
};

let cachedToken;

export default function () {
    const execution = config.execution || {};
    const mode = execution.mode || 'sequential';
    const groups = normalizeGroups(config, mode);

    groups.forEach((endpointGroup) => {
        group(endpointGroup.name, () => {
            runGroup(endpointGroup);
        });
    });
}

function normalizeGroups(testConfig, fallbackMode) {
    if (Array.isArray(testConfig.endpointGroups) && testConfig.endpointGroups.length > 0) {
        return testConfig.endpointGroups;
    }

    const endpoints = Array.isArray(testConfig.endpoints) ? testConfig.endpoints : [];
    return [
        {
            name: 'default',
            mode: fallbackMode,
            endpoints
        }
    ];
}

function runGroup(endpointGroup) {
    if (!endpointGroup.endpoints || endpointGroup.endpoints.length === 0) {
        return;
    }

    if (endpointGroup.mode === 'parallel') {
        const requests = endpointGroup.endpoints
            .filter((endpoint) => !endpoint.skip)
            .map((endpoint) => buildRequest(endpoint, endpointGroup.name));
        http.batch(requests);
        return;
    }

    endpointGroup.endpoints.forEach((endpoint) => {
        if (endpoint.skip) {
            return;
        }
        const request = buildRequest(endpoint, endpointGroup.name);
        http.request(request.method, request.url, request.body, request.params);
    });
}

function buildRequest(endpoint, groupName) {
    const resolvedPath = resolveTemplate(endpoint.path, config);
    const url = `${config.baseURL}${resolvedPath}`;
    const { body, headers } = buildBodyAndHeaders(endpoint);
    const tags = buildTags(endpoint, groupName, resolvedPath);

    return {
        method: endpoint.method || 'GET',
        url,
        body,
        params: {
            headers,
            tags
        }
    };
}

function buildBodyAndHeaders(endpoint) {
    const baseHeaders = Object.assign({}, endpoint.headers || {});
    const authHeaders = endpoint.auth ? getAuthHeaders() : {};
    const headers = Object.assign({}, baseHeaders, authHeaders);
    const resolvedBody = resolveTemplate(endpoint.body, config);

    if (resolvedBody === undefined || resolvedBody === null) {
        return { body: null, headers };
    }

    if (typeof resolvedBody === 'string') {
        return { body: resolvedBody, headers };
    }

    if (!headers['Content-Type']) {
        headers['Content-Type'] = 'application/json';
    }

    return { body: JSON.stringify(resolvedBody), headers };
}

function buildTags(endpoint, groupName, resolvedPath) {
    return Object.assign(
        {},
        endpoint.tags || {},
        {
            name: endpoint.name || resolvedPath,
            group: groupName
        }
    );
}

function getAuthHeaders() {
    if (!cachedToken) {
        cachedToken = logIn(config);
    }

    return {
        Authorization: `Bearer ${cachedToken}`
    };
}

function resolveTemplate(value, context) {
    if (value === undefined || value === null) {
        return value;
    }

    if (typeof value === 'string') {
        return value.replace(/\{([^}]+)\}/g, (match, key) => {
            const trimmedKey = key.trim();
            const replacement = context[trimmedKey];
            return replacement === undefined ? match : String(replacement);
        });
    }

    if (Array.isArray(value)) {
        return value.map((item) => resolveTemplate(item, context));
    }

    if (typeof value === 'object') {
        return Object.fromEntries(
            Object.entries(value).map(([key, nestedValue]) => [
                key,
                resolveTemplate(nestedValue, context)
            ])
        );
    }

    return value;
}