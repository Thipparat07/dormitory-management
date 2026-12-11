const isPublicDomain =
    typeof window !== 'undefined' && window.location.hostname.endsWith('baantable.uk');

export const environment = {
    production: false,
    apiEndpoint: isPublicDomain ? 'https://api-dorm.baantable.uk' : 'http://localhost:3000'
};
