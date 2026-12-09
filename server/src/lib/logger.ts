let counter = 0;

function requestLog(): void {
    counter += 1;
    console.log(`request count: ${counter}`);
}

const getServerHealth = ({ params }: Context) => {
    return "Hello"
}

export default getServerHealth;
